import numpy as np
import pandas as pd
from MPS_functions import *

Loss_matrix = pd.read_csv("Loss_matrix_VIX.csv")
MPS_matrix = MPS(Loss_matrix, 150, 0.2, 0.1,
                 2000.0, beta_search=20, alpha_search=20, bootstrap=50, lable='VIX')
