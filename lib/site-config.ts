const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://vedashiherbals.com";
const SITE_DOMAIN = (() => {
  try {
    return new URL(SITE_URL).hostname;
  } catch {
    return "vedashiherbals.com";
  }
})();

export const SITE_CONFIG = {
  name: "Vedashi Herbals",
  domain: SITE_DOMAIN,
  url: SITE_URL,
  locale: "ru-RU",
  currency: {
    code: "RUB",
    symbol: "₽",
  },
  company: {
    name: "ООО ВЕДАШИ ХЕРБАЛС",
    address: "117292, г. Москва, вн.тер.г. муниципальный округ Академический, ул. Шверника, д. 6, к. 1, помещ. 8П",
    email: "info@vedashiherbals.com",
    phone: "+7-985-110-01-35",
    director: "Андреев Кирилл Павлович",
    inn: "9727117720",
    kpp: "772701001",
    ogrn: "1257700504709"
  }
};
