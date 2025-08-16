setwd("~/Documents/Project/MPS_formal")


ts_name <- 'ETT1' # 3-Month Treasury Bill Secondary Market Rate, Discount Basis
data <- read.csv("real_data/ETT/ETT1_daily_average.csv", 
                 header=TRUE, check.names = FALSE)
df <- ts(data$OT)


#RPI = RPI-mean(RPI)
#RPI <- log(RPI[-1])-log(RPI[-length(RPI)])
#md_date <- md$sasdate[-1]
#RPI <- RPI[600:length(RPI)]
ts.plot(df)

t <- 1:length(df)
t_1 <- t
t_2 <- (t^2-mean(t^2))/length(df)^2
t_3 <- (t^3)/length(df)^3

## Seasonality trend

per <- 7
s_1 <- cbind(cos(2*pi*t/per), sin(2*pi*t/per))

s_2 <- cbind(cos(2*pi*2*t/per), sin(2*pi*2*t/per))

s_3 <- cbind(cos(2*pi*3*t/per), sin(2*pi*3*t/per))

col_names <- c()
for(i in 1:3){
  for(j in 1:3){
    col_names <- c(col_names, paste0(i,j))
  }
}
col_names <- paste0('model', col_names)
col_names <- c('model00', col_names)

loss_matrix <- data.frame(matrix(ncol = length(col_names), nrow = 0))
colnames(loss_matrix) <- col_names
file_name <- paste0(ts_name, '-', Sys.Date(),'.csv')
write.csv(loss_matrix, file = file_name, row.names = FALSE)

train_size <- 90 # 120/240
#(train_size+1)
for(index in (train_size+1):(length(df)-1)){
  model0 <- arima(df[1:index], order = c(1,0,0), method="CSS")
  pred <- predict(model0, se.fit = FALSE)
  loss_row <- c((pred-df[index+1])^2)
  
  xreg_poly <- matrix(ncol = 0, nrow = index+1)
  for(poly_inde in 1:3){
    xreg_poly <- cbind(xreg_poly, get(paste0('t','_', poly_inde))[1:(index+1)])
    xreg_part <- xreg_poly
    for(season_inde in 1:3){
      print(c(index, poly_inde, season_inde))
      xreg_part <- cbind(xreg_part, get(paste0('s','_', season_inde))[1:(index+1), ])
      mod <- arima(df[1:index], order = c(1,0,0), xreg = xreg_part[-nrow(xreg_part), ], 
                   method='CSS')
      pred <- predict(mod, se.fit = FALSE, newxreg = matrix(xreg_part[nrow(xreg_part),], nrow=1))
      loss_row <- c(loss_row, (pred-df[index+1])^2)
    }
  }
  loss_row <- matrix(loss_row, ncol=10)
  write.table(loss_row, file_name, sep = ",", col.names = FALSE, row.names = FALSE, append = TRUE)
}


##################### VIX ##################
ts_name <- 'VIX' # 3-Month Treasury Bill Secondary Market Rate, Discount Basis
data <- read.csv("real_data/VIX/VIXCLS.csv", 
                 header=TRUE, check.names = FALSE)
df <- ts(data$VIXCLS)
plot(df)
attributes(df)
library(imputeTS)
library(ggplot2)
df <- na_interpolation(df)
df <- data.frame(df)
colnames(df) <- c('VIXCLS')

library(TSA)
acf(diff(df,1))
pacf(diff(df,1))

write.csv(df, 'real_data/VIX/VIXCLS_fill.csv', row.names=data$observation_date)


ts_name <- 'VIX' # 3-Month Treasury Bill Secondary Market Rate, Discount Basis
data <- read.csv("~/Documents/Project/MPS/real_data/VIXCLS_fill.csv", 
                 header=TRUE, check.names = FALSE)
df <- ts(data$VIXCLS)


#RPI = RPI-mean(RPI)
#RPI <- log(RPI[-1])-log(RPI[-length(RPI)])
#md_date <- md$sasdate[-1]
#RPI <- RPI[600:length(RPI)]
ts.plot(df)

t <- 1:length(df)
t_1 <- t
t_2 <- (t^2-mean(t^2))/length(df)^2
t_3 <- (t^3)/length(df)^3

## Seasonality trend
col_names <- c()
for(i in 1:3){
  col_names <- c(col_names, i)
}
col_names <- paste0('model', col_names)
col_names <- c('model00', col_names)
col_names <- c(col_names, 'TAR', 'STAR')

loss_matrix <- data.frame(matrix(ncol = length(col_names), nrow = 0))
colnames(loss_matrix) <- col_names
file_name <- paste0(ts_name, '-', Sys.Date(),'-R-200.csv')
write.csv(loss_matrix, file = file_name, row.names = FALSE)

train_size <- 90 # 120/240
#(train_size+1)
for(index in 200:(length(df)-1)){
  model0 <- arima(df[1:index], order = c(1,0,0), method="CSS")
  pred <- predict(model0, se.fit = FALSE)
  loss_row <- c((pred-df[index+1])^2)
  
  xreg_poly <- matrix(ncol = 0, nrow = index+1)
  for(poly_inde in 1:3){
    xreg_poly <- cbind(xreg_poly, get(paste0('t','_', poly_inde))[1:(index+1)])
    xreg_part <- xreg_poly
    
    print(c(index, poly_inde))
    mod <- arima(df[1:index], order = c(1,0,0), xreg = xreg_part[-nrow(xreg_part), ], 
                 method='CSS')
    pred <- predict(mod, se.fit = FALSE, newxreg = matrix(xreg_part[nrow(xreg_part),], nrow=1))
    loss_row <- c(loss_row, (pred-df[index+1])^2)
    
  }
  
  TAR <- tar(df[1:index], p1=1, p2=1, d=2)
  TAR_p <- predict(TAR)$fit
  loss_row <- c(loss_row, (TAR_p-df[index+1])^2)
  
  STAR <- star(df[1:index], mTh=c(0,1), noRegime = 5,, control=list(maxit=100), trace=FALSE)
  STAR_p <- as.numeric(predict(STAR))
  loss_row <- c(loss_row, (STAR_p-df[index+1])^2)
  
  loss_row <- matrix(loss_row, ncol=7)
  write.table(loss_row, file_name, sep = ",", col.names = FALSE, row.names = FALSE, append = TRUE)
}


