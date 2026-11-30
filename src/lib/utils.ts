export function formatINR(amount: number): string {
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)} Cr`;
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)} L`;
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(date: string | Date): string {
  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function getDaysOverdue(deadline: string | Date): number {
  return Math.floor((Date.now() - new Date(deadline).getTime()) / 86400000);
}

export function getDaysRemaining(expiry: string | Date): number {
  return Math.ceil((new Date(expiry).getTime() - Date.now()) / 86400000);
}

export function slaBadgeColor(deadline: string | Date, resolved: boolean): string {
  if (resolved) return "bg-green-600 text-white";
  const days = getDaysOverdue(deadline);
  if (days > 30) return "bg-red-900 text-white animate-pulse";
  if (days > 15) return "bg-red-600 text-white";
  if (days > 0) return "bg-orange-500 text-white";
  return "bg-green-700 text-white";
}

export function getDistanceMeters(
  lat1: number, lon1: number, lat2: number, lon2: number
): number {
  const R = 6371000;
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
