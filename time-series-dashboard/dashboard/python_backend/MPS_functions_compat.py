import numpy as np
import pandas as pd
import datetime

import rpy2.robjects as robjects
from rpy2.robjects import pandas2ri
from rpy2.robjects.packages import importr


def MPS(Loss, start, alpha_bar, gamma, lambda_max,
        beta_search=10, alpha_search=10, T=1, B=100, bootstrap=100, lable=''):
    MPS_all = pd.DataFrame(columns=['t', 'MPS', 'uncal_MPS', 'mis_cover_rate', 'uncal_cover_rate',
                                    'alpha_t', 'lambda_t', 'beta_t'])
    file_path = 'MPS_logs_' + datetime.datetime.today().strftime('%Y_%m_%d_') + lable + '.csv'

    MPS_all.to_csv(file_path, index=False)

    K = len(Loss)
    alpha_t = alpha_bar
    lambda_t = lambda_max / 2

    alpha_barr = robjects.FloatVector([alpha_bar])
    robjects.r.assign('alpha_barr', alpha_barr)

    bootstrapr = robjects.IntVector([bootstrap])
    robjects.r.assign('bootstrapr', bootstrapr)

    # Use new conversion context instead of deprecated activate/deactivate
    with robjects.conversion.localconverter(robjects.default_converter + pandas2ri.converter):
        MCS = importr('MCS')
        parallel = importr('parallel')
        Loss_r = robjects.conversion.py2rpy(Loss)
        robjects.r.assign('Loss', Loss_r)

        # find F_t
        F_t = np.zeros(B)
        for t in range(B):
            tr = robjects.IntVector([start - t - 1])
            robjects.r.assign('tr', tr)

            beta_t = 0.0
            for beta_t_try in np.arange(0, 1, 1.0 / beta_search):
                beta_tr = robjects.FloatVector([beta_t_try])
                robjects.r.assign('beta_tr', beta_tr)
                robjects.r('''
                library(MCS)
                library(parallel)
                sink("/dev/null")
                MCS_t = MCSprocedure(Loss=Loss[1:(tr-1),], alpha=beta_tr, B=bootstrapr,
                        statistic='Tmax', cl=NULL)
                sink()
                outr <- colnames(Loss)[which.min(Loss[tr, ])] %in% MCS_t@Info$model.names
                ''')
                if not int(robjects.r('outr')[0]):
                    break
                beta_t = beta_t_try

            F_t[t] = beta_t - 1.0 / beta_search

        F_t = np.flip(F_t)

        mis_cover_rate = []
        for t in range(K - start):
            tr = robjects.IntVector([start + t])
            robjects.r.assign('tr', tr)

            # update F_t
            beta_t = 0.0
            for beta_t_try in np.arange(0, 1, 1.0 / beta_search):
                beta_tr = robjects.FloatVector([beta_t_try])
                robjects.r.assign('beta_tr', beta_tr)
                robjects.r('''
                library(MCS)
                sink("/dev/null")
                MCS_t = MCSprocedure(Loss=Loss[1:(tr-1),], alpha=beta_tr, B=bootstrapr, statistic='Tmax',
                        cl=NULL)
                outr <- colnames(Loss)[which.min(Loss[tr, ])] %in% MCS_t@Info$model.names
                sink()
                ''')
                if not int(robjects.r('outr')[0]):
                    break
                beta_t = beta_t_try

            F_t = np.append(F_t[1:], beta_t - 1.0 / beta_search)

            # update alpha_t
            alpha_t_loss = np.zeros(alpha_search)
            for alpha_index in range(alpha_search):
                alpha_try = (alpha_index + 1) / alpha_search
                alpha_tryr = robjects.FloatVector([alpha_try])
                robjects.r.assign('alpha_tryr', alpha_tryr)
                robjects.r('''
                library(MCS)
                sink("/dev/null")
                MCS_t = MCSprocedure(Loss=Loss[1:tr,], alpha=alpha_tryr, B=bootstrapr, statistic='Tmax',
                        cl=NULL)
                sink()
                Lossr <- length(MCS_t@Info$model.names)
                ''')

                alpha_t_loss[alpha_index] = (int(robjects.r('Lossr')[0]) +
                                             lambda_t * (1 - alpha_bar) * (F_t < alpha_try).mean())

            alpha_t = ((int(np.argmin(alpha_t_loss)) + 1) / alpha_search) * (lambda_t < lambda_max)

            # get MPS
            alpha_tr = robjects.FloatVector([alpha_t])
            robjects.r.assign('alpha_tr', alpha_tr)
            robjects.r('''
            library(MCS)
            print(c(alpha_tr, alpha_barr))
            sink("/dev/null")
            if (alpha_tr != 0){
                MCS_t <- MCSprocedure(Loss=Loss[1:tr,], alpha=alpha_tr, B=bootstrapr, statistic='Tmax',
                    cl=NULL)
                MCSr <- MCS_t@Info$model.names
            } else{
                MCSr <- colnames(Loss)
            }

            uncal_MPSt <- MCSprocedure(Loss=Loss[1:tr,], alpha=alpha_barr, B=bootstrapr, statistic='Tmax',
                    cl=NULL)
            uncal_MPSr <- uncal_MPSt@Info$model.names
            sink()
            lambda_outr <- !colnames(Loss)[which.min(Loss[tr+1, ])] %in% MCSr
            uncal_outr <- !colnames(Loss)[which.min(Loss[tr+1, ])] %in% uncal_MPSr
            ''')
            MPS_set = robjects.r('MCSr')
            uncal_MPS_set = robjects.r('uncal_MPSr')

            # update lambda_t
            lambda_t = lambda_t - gamma * lambda_max * (alpha_bar - int(robjects.r('lambda_outr')[0]))

            MPS_new_row = pd.DataFrame({'t': t,
                                        'MPS': [MPS_set],
                                        'uncal_MPS': [uncal_MPS_set],
                                        'mis_cover_rate': int(robjects.r('lambda_outr')[0]),
                                        'uncal_cover_rate': int(robjects.r('uncal_outr')[0]),
                                        'alpha_t': alpha_t,
                                        'lambda_t': lambda_t,
                                        'beta_t': beta_t})
            MPS_new_row.to_csv(file_path, mode='a', index=False, header=False)

    return MPS_all 