export interface Unit {
  /** What kind of quantity it measures. */
  kind: string;
  symbol: string;
  /** Ways to type it, lowercase. */
  names: string[];
  toBase: (value: number) => number;
  fromBase: (value: number) => number;
}

const scaled = (kind: string, symbol: string, factor: number, names: string): Unit => ({
  kind,
  symbol,
  names: [symbol.toLowerCase(), ...names.split("|")].filter(Boolean),
  toBase: (value) => value * factor,
  fromBase: (value) => value / factor,
});

export const UNITS: Unit[] = [
  scaled("Length", "mm", 0.001, "millimeter|millimeters|millimetre|millimetres"),
  scaled("Length", "cm", 0.01, "centimeter|centimeters|centimetre|centimetres"),
  scaled("Length", "m", 1, "meter|meters|metre|metres"),
  scaled("Length", "km", 1000, "kilometer|kilometers|kilometre|kilometres"),
  scaled("Length", "in", 0.0254, 'inch|inches|"'),
  scaled("Length", "ft", 0.3048, "foot|feet|'"),
  scaled("Length", "yd", 0.9144, "yard|yards"),
  scaled("Length", "mi", 1609.344, "mile|miles"),
  scaled("Mass", "mg", 0.000001, "milligram|milligrams"),
  scaled("Mass", "g", 0.001, "gram|grams"),
  scaled("Mass", "kg", 1, "kilogram|kilograms|kilo|kilos"),
  scaled("Mass", "t", 1000, "tonne|tonnes"),
  scaled("Mass", "oz", 0.028349523125, "ounce|ounces"),
  scaled("Mass", "lb", 0.45359237, "lbs|pound|pounds"),
  scaled("Mass", "st", 6.35029318, "stone|stones"),
  {
    kind: "Temperature",
    symbol: "°C",
    names: ["°c", "c", "celsius"],
    toBase: (value) => value + 273.15,
    fromBase: (value) => value - 273.15,
  },
  {
    kind: "Temperature",
    symbol: "°F",
    names: ["°f", "f", "fahrenheit"],
    toBase: (value) => ((value - 32) * 5) / 9 + 273.15,
    fromBase: (value) => ((value - 273.15) * 9) / 5 + 32,
  },
  scaled("Temperature", "K", 1, "kelvin"),
  scaled("Area", "cm²", 0.0001, "cm2|sq cm"),
  scaled("Area", "m²", 1, "m2|sq m|square meter|square meters|square metre|square metres"),
  scaled("Area", "ha", 10_000, "hectare|hectares"),
  scaled("Area", "km²", 1_000_000, "km2|sq km"),
  scaled("Area", "ft²", 0.09290304, "ft2|sq ft|sqft|square feet|square foot"),
  scaled("Area", "acre", 4046.8564224, "acres"),
  scaled("Area", "mi²", 2_589_988.110336, "mi2|sq mi"),
  scaled("Volume", "mL", 0.001, "milliliter|milliliters|millilitre|millilitres"),
  scaled("Volume", "L", 1, "liter|liters|litre|litres"),
  scaled("Volume", "m³", 1000, "m3|cubic meter|cubic meters"),
  scaled("Volume", "tsp", 0.00492892159375, "teaspoon|teaspoons"),
  scaled("Volume", "tbsp", 0.01478676478125, "tablespoon|tablespoons"),
  scaled("Volume", "cup", 0.2365882365, "cups"),
  scaled("Volume", "US fl oz", 0.0295735295625, "fl oz|floz|fluid ounce|fluid ounces"),
  scaled("Volume", "US gal", 3.785411784, "gal|gallon|gallons"),
  scaled("Volume", "UK gal", 4.54609, "imperial gallon|imperial gallons"),
  scaled("Speed", "m/s", 1, "mps"),
  scaled("Speed", "km/h", 1 / 3.6, "kmh|kph"),
  scaled("Speed", "mph", 0.44704, "mi/h"),
  scaled("Speed", "knot", 1852 / 3600, "knots|kn|kt"),
  scaled("Pressure", "Pa", 1, "pascal|pascals"),
  scaled("Pressure", "kPa", 1000, ""),
  scaled("Pressure", "bar", 100_000, "bars"),
  scaled("Pressure", "psi", 6894.757293168, ""),
  scaled("Pressure", "atm", 101_325, ""),
  scaled("Energy", "J", 1, "joule|joules"),
  scaled("Energy", "kJ", 1000, ""),
  scaled("Energy", "cal", 4.184, "calorie|calories"),
  scaled("Energy", "kcal", 4184, ""),
  scaled("Energy", "kWh", 3_600_000, ""),
  scaled("Power", "W", 1, "watt|watts"),
  scaled("Power", "kW", 1000, "kilowatt|kilowatts"),
  scaled("Power", "hp", 745.6998715822702, "horsepower"),
  scaled("Angle", "°", Math.PI / 180, "deg|degree|degrees"),
  scaled("Angle", "rad", 1, "radian|radians"),
  scaled("Angle", "turn", 2 * Math.PI, "turns|rev"),
  scaled("Force", "N", 1, "newton|newtons"),
  scaled("Force", "lbf", 4.4482216152605, "pound-force"),
  scaled("Force", "kgf", 9.80665, "kilogram-force"),
];

export const BY_NAME = new Map(UNITS.flatMap((unit) => unit.names.map((name) => [name, unit] as const)));
