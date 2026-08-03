/**
 * Formats monetary amounts in Indian Rupees (INR) format according to standard Indian numbering rules.
 * Examples:
 *   10       -> ₹10
 *   100      -> ₹100
 *   1000     -> ₹1,000
 *   10000    -> ₹10,000
 *   125000   -> ₹1,25,000
 *   7500.5   -> ₹7,500.50
 */
export const formatINR = (val) => {
  if (val === null || val === undefined) return '₹0';
  const num = typeof val === 'number' ? val : parseFloat(val);
  if (isNaN(num)) return '₹0';

  const hasDecimals = num % 1 !== 0;
  const formattedStr = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: hasDecimals ? 2 : 0,
    minimumFractionDigits: hasDecimals ? 2 : 0,
  }).format(num);

  return `₹${formattedStr}`;
};

export default formatINR;
