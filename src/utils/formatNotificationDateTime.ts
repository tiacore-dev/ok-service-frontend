export const formatNotificationDateTime = (
  value: number | null | undefined,
) => {
  if (value === null || value === undefined) return "—";

  const timestamp =
    value < 100_000_000_000
      ? value * 1000
      : value > 100_000_000_000_000
        ? value / 1000
        : value;

  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp));
};
