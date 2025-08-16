import numpy as np
import pandas as pd
import datetime

import rpy2.robjects as robjects
from rpy2.robjects import pandas2ri
from rpy2.robjects.packages import importr
from MPS_functions import *

T = 2000
np.random.seed(2024)
Loss_matrix = np.random.rand(T, 10)
lcl_len = 25 #10/40
lcl_start = ((50 - lcl_len) * np.random.rand(int(T / 50))).astype(int) + 50 * np.arange(int(T / 50))
lcl_index = []
for ind in range(lcl_len):
    lcl_index += list(lcl_start + ind)

Loss_matrix[:, 0] = 1
Loss_matrix[lcl_index, 0] = 0.5
Loss_matrix[:, 0] = Loss_matrix[:, 0] + np.random.rand(T)
lcl_len = 25
lcl_start = ((50 - lcl_len) * np.random.rand(int(T / 50))).astype(int) + 50 * np.arange(int(T / 50))
lcl_index = []
for ind in range(lcl_len):
    lcl_index += list(lcl_start + ind)

Loss_matrix[:, 1] = 1
Loss_matrix[lcl_index, 1] = 0.5
Loss_matrix[:, 1] = Loss_matrix[:, 1] + np.random.rand(T)
Loss_matrix[:, 2:] = 2*np.random.rand(T, 8)

candidate_models = ['mod'+str(i) for i in range(10)]
Loss_matrix = pd.DataFrame(Loss_matrix, columns=candidate_models)
# print(Loss_matrix)

MPS_matrix = MPS(Loss_matrix, 500, 0.2, 0.1,
                 2000.0, beta_search=20, alpha_search=20, bootstrap=100, lable='local_25')
