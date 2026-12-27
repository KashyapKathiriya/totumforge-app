import type { OptionValues, Sample } from "../../core/contract";

const gives = (amount: string, expect: string, options: OptionValues = {}): Sample => ({ name: amount, inputs: { amount }, options, expect });
const fails = (amount: string): Sample => ({ name: amount, inputs: { amount }, error: "invalid_input" });

const samples: Sample[] = [
  gives("5 ft 3 in to cm", "160.02 cm"),
  gives("5'3\" to cm", "160.02 cm"),
  gives("10 in in cm", "25.4 cm"),
  gives("100 C to F", "212 °F"),
  gives("-40 °F in °C", "-40 °C"),
  gives("1 mi to km", "1.60934 km"),
  gives("1,000 g to kg", "1 kg"),
  gives("2 sq m to sq ft", "21.5278 ft²"),
  gives("90 deg to rad", "1.5708 rad", { digits: 5 }),
  gives("1 kWh to J", "3,600,000 J"),
  gives("1 nmi to m", "1,852 m"),
  gives("2 qt to pt", "4 US pt"),
  gives("90 min to h", "1.5 h"),
  gives("1 kWh to Wh", "1,000 Wh"),
  gives("1,5 kg to g", "1,500 g"),
  fails("5 ft to kg"),
  fails("5 ft 3 kg"),
  fails("5 blorps"),
  fails("five feet"),
  fails("20 C 5 C"),
  gives("-5 ft 3 in to in", "-63 in"),
  gives("1 m2 in ft2", "10.7639 ft²"),
];
export default samples;
