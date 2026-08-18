export * from "./generated/api";
// Note: generated/types re-exports plain TS interfaces for request bodies that
// duplicate names already exported as zod schemas above (e.g. CreateAlertBody,
// UpdateAlertBody, CheckAlertsBody, UpdateProfileBody). Those are unused
// elsewhere in the codebase (routes use the zod schema for .parse/.safeParse),
// so we exclude them here to avoid an ambiguous-export compile error.
export type {
  CheckAlertsBodyRates,
  ConversionResult,
  ConvertCurrencyParams,
  CreateAlertBodyType,
  DeleteAlert200,
  ErrorResponse,
  ExchangeRatesResponseRates,
  ExchangeRatesResponse,
  GetNewsParams,
  GetRateHistoryParams,
  GetRateHistoryPeriod,
  GoldKarat,
  GoldPricesResponse,
  HealthStatus,
  MetalPricesResponse,
  MetalPrice,
  NewsItem,
  PriceAlert,
  PriceAlertType,
  RateHistoryPoint,
  RateHistoryResponse,
  UpdateAlertBodyType,
  UserProfile,
} from "./generated/types";
