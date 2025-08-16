import numpy as np
import pandas as pd

from MPS_functions import *

import tensorflow as tf
from sklearn.ensemble import RandomForestRegressor

file_path = 'Loss_matrix_VIX.csv'
df = pd.read_csv('real_data/VIX/VIXCLS_fill.csv')['VIXCLS'].to_numpy()

x_train, y_train = create_sequences(df.reshape((-1, 1)), 10)
column_names = ['RF', 'NN', 'LSTM', 'Transformer']
Loss_matrix_py = pd.DataFrame(columns=column_names)
for t in range(90, y_train.shape[0]):
    errors = []
    rf_model = RandomForestRegressor(n_estimators=100, random_state=42)
    rf_model.fit(x_train[:t, :], y_train[:t])
    errors += [(rf_model.predict(x_train[t:t + 1, :])[0] - y_train[t]) ** 2]

    NN = tf.keras.models.Sequential([
        tf.keras.layers.Dense(10, activation='relu', input_dim=x_train.shape[1]),
        tf.keras.layers.Dense(10, activation='relu'),
        tf.keras.layers.Dense(1)
    ])
    NN.compile(optimizer='adam', loss='mean_squared_error')
    NN.fit(x_train[:t, :], y_train[:t, ], epochs=20, batch_size=16)
    errors += [(NN.predict(x_train[[t - 1], :])[0][0] - y_train[t]) ** 2]

    LSTM_mod = tf.keras.models.Sequential([
        tf.keras.layers.LSTM(units=100, return_sequences=False, input_shape=(x_train.shape[1], 1)),
        tf.keras.layers.Dense(units=1)
    ])
    LSTM_mod.compile(optimizer='adam', loss='mean_squared_error')
    LSTM_mod.fit(x_train[:t, :], y_train[:t], epochs=20, batch_size=16)
    errors += [(LSTM_mod.predict(x_train[[t - 1], :])[0][0] - y_train[t]) ** 2]

    Transformer = build_decoder_only_transformer2(input_shape=(None, 10, 1), num_heads=8, ff_dim=16, num_layers=2)
    Transformer.compile(optimizer='adam', loss='mse', metrics=['mae'])
    Transformer.fit(x_train[:t, :].reshape((t, 10, 1)), y_train[:t].reshape((t, 1)),
                    epochs=20, batch_size=16)
    errors += [(Transformer.predict(x_train[[t - 1], :])[0][0][0] - y_train[t])** 2]

    new_row = pd.DataFrame([{k: v for (k, v) in zip(column_names, errors)}])
    Loss_matrix_py = pd.concat([Loss_matrix_py, new_row], ignore_index=True)

Loss_matrix_py.to_csv(file_path, index=False, header=False)
