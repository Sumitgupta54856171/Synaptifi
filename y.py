import yfinance as yf

company = yf.Ticker("GOOGL")
info = company.info

print(info.get("longName"))
print(info.get("longBusinessSummary"))
print(company.institutional_holders)