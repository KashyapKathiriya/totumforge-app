import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "geojson-tools",
  ref: "DAT-16",
  name: "GeoJSON tools",
  description: "Check, map and convert GeoJSON, GPX and KML",
  category: "data",
  aliases: ["geojson", "gpx to geojson", "kml to geojson", "geojson viewer", "gpx viewer"],
  layout: "view",
  network: "none",
  inputs: [],
  options: [
    {
      id: "to",
      type: "choice",
      label: "Convert to",
      default: "geojson",
      choices: [
        { value: "geojson", label: "GeoJSON" },
        { value: "gpx", label: "GPX" },
        { value: "kml", label: "KML" },
      ],
    },
  ],
});
