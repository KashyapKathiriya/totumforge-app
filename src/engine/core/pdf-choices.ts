/**
 * The lists that PDF tools offer. They are apart from the code that makes PDFs, because every page
 * reads the tool declarations and would otherwise load the whole PDF library with them.
 */
export const PAPER_CHOICES = [
  { value: "a4", label: "A4" },
  { value: "letter", label: "Letter" },
  { value: "legal", label: "Legal" },
  { value: "a3", label: "A3" },
  { value: "a5", label: "A5" },
];
export const PLACE_CHOICES = [
  { value: "top-left", label: "Top left" },
  { value: "top-center", label: "Top middle" },
  { value: "top-right", label: "Top right" },
  { value: "middle-left", label: "Middle left" },
  { value: "center", label: "Middle" },
  { value: "middle-right", label: "Middle right" },
  { value: "bottom-left", label: "Bottom left" },
  { value: "bottom-center", label: "Bottom middle" },
  { value: "bottom-right", label: "Bottom right" },
];
