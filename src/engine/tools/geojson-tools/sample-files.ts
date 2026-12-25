/** A walk, a lake and two places. */
export async function sampleFiles() {
  const data = {
    type: "FeatureCollection",
    features: [
      { type: "Feature", properties: { name: "Boat house" }, geometry: { type: "Point", coordinates: [13.0012, 52.4021] } },
      { type: "Feature", properties: { name: "Mill" }, geometry: { type: "Point", coordinates: [13.0231, 52.4113] } },
      {
        type: "Feature",
        properties: { name: "Shore walk" },
        geometry: {
          type: "LineString",
          coordinates: [
            [13.0012, 52.4021],
            [13.0061, 52.4075],
            [13.0143, 52.4092],
            [13.0231, 52.4113],
          ],
        },
      },
      {
        type: "Feature",
        properties: { name: "Lake" },
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [13.004, 52.399],
              [13.018, 52.4],
              [13.022, 52.406],
              [13.012, 52.407],
              [13.004, 52.399],
            ],
          ],
        },
      },
    ],
  };
  return [{ name: "shore-walk.geojson", blob: new Blob([JSON.stringify(data)]), type: "text/plain" }];
}
