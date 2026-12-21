const dateFormatter = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" });
const numberFormatter = new Intl.NumberFormat("fr-FR", { notation: "compact" });

export const formatDate = (value) => (value ? dateFormatter.format(new Date(value)) : "");
export const formatCount = (value) => numberFormatter.format(value ?? 0);
