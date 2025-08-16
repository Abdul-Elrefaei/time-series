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
Loss_matrix[:,0] = 0.8*Loss_matrix[:,0]
Loss_matrix[:, 1:] = 2*np.random.rand(T, 9)
#Loss_matrix[:,0:2] = 0.8*Loss_matrix[:,0:2]
#Loss_matrix[:, 2:] = 2*np.random.rand(T, 8)
candidate_models = ['mod'+str(i) for i in range(10)]
Loss_matrix = pd.DataFrame(Loss_matrix, columns=candidate_models)

MPS_matrix = MPS(Loss_matrix, 500, 0.4, 0.1,
                 2000.0, beta_search=20, alpha_search=20, bootstrap=100, lable='rand_1_lalpha')
