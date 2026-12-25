export interface Locale {
  first: string[];
  last: string[];
  /** City and country always match. */
  cities: string[];
  country: string;
  /** "#" is replaced with a random digit. These ranges are set aside for fiction, or cannot be dialled. */
  phones: string[];
  companyEnds: string[];
}
const list = (text: string) => text.split(",");

export const LOCALES: Record<string, Locale> = {
  "en-US": {
    first: list(
      "James,Mary,Robert,Patricia,John,Jennifer,Michael,Linda,David,Elizabeth,William,Barbara,Richard,Susan,Joseph,Jessica,Thomas,Karen,Daniel,Nancy,Ethan,Olivia,Noah,Ava",
    ),
    last: list(
      "Smith,Johnson,Williams,Brown,Jones,Garcia,Miller,Davis,Rodriguez,Martinez,Hernandez,Lopez,Wilson,Anderson,Thomas,Taylor,Moore,Jackson,Martin,Lee,Thompson,White,Clark,Lewis",
    ),
    cities: list("New York,Los Angeles,Chicago,Houston,Phoenix,Philadelphia,San Antonio,San Diego,Dallas,Austin,Seattle,Denver,Boston,Portland"),
    country: "United States",
    phones: list("+1 202-555-01##,+1 312-555-01##,+1 415-555-01##,+1 617-555-01##"),
    companyEnds: list("Inc,LLC,Group,Co"),
  },
  "en-GB": {
    first: list("Oliver,Amelia,George,Isla,Harry,Ava,Jack,Emily,Charlie,Sophie,Thomas,Grace,Oscar,Lily,William,Freya,Henry,Evie,Alfie,Poppy"),
    last: list(
      "Smith,Jones,Taylor,Brown,Williams,Wilson,Johnson,Davies,Robinson,Wright,Thompson,Evans,Walker,White,Roberts,Green,Hall,Wood,Harris,Clarke",
    ),
    cities: list("London,Birmingham,Manchester,Glasgow,Leeds,Liverpool,Bristol,Sheffield,Edinburgh,Cardiff,Belfast,Nottingham"),
    country: "United Kingdom",
    phones: list("+44 7700 900###"),
    companyEnds: list("Ltd,plc,Group,& Sons"),
  },
  "en-IN": {
    first: list("Aarav,Vivaan,Aditya,Arjun,Rohan,Rahul,Vikram,Karthik,Sanjay,Imran,Ananya,Diya,Priya,Isha,Kavya,Meera,Neha,Pooja,Zoya,Lakshmi"),
    last: list("Sharma,Verma,Iyer,Menon,Nair,Reddy,Rao,Patel,Shah,Gupta,Kumar,Singh,Das,Bose,Banerjee,Khan,Kulkarni,Joshi,Pillai,Chopra"),
    cities: list("Mumbai,Delhi,Bengaluru,Hyderabad,Chennai,Kolkata,Pune,Ahmedabad,Jaipur,Lucknow,Kochi,Mysuru"),
    country: "India",
    phones: list("+91 00000 #####"),
    companyEnds: list("Pvt Ltd,Limited,Industries,& Co"),
  },
  "de-DE": {
    first: list("Lukas,Leon,Finn,Jonas,Felix,Paul,Elias,Max,Jürgen,Björn,Anna,Emma,Mia,Lena,Hannah,Sophie,Lea,Marie,Käthe,Greta"),
    last: list(
      "Müller,Schmidt,Schneider,Fischer,Weber,Meyer,Wagner,Becker,Schulz,Hoffmann,Schäfer,Koch,Bauer,Richter,Klein,Wolf,Schröder,Neumann,Groß,Krüger",
    ),
    cities: list("Berlin,Hamburg,München,Köln,Frankfurt am Main,Stuttgart,Düsseldorf,Leipzig,Dortmund,Essen,Bremen,Dresden"),
    country: "Deutschland",
    phones: list("+49 30 23125###"),
    companyEnds: list("GmbH,AG,KG,GbR"),
  },
  "fr-FR": {
    first: list("Gabriel,Léo,Raphaël,Louis,Arthur,Jules,Hugo,Lucas,Théo,Noé,Emma,Louise,Jade,Alice,Chloé,Lina,Léa,Manon,Inès,Camille"),
    last: list(
      "Martin,Bernard,Dubois,Thomas,Robert,Richard,Petit,Durand,Leroy,Moreau,Simon,Laurent,Lefèvre,Michel,Garcia,David,Bertrand,Roux,Vincent,Fournier",
    ),
    cities: list("Paris,Marseille,Lyon,Toulouse,Nice,Nantes,Montpellier,Strasbourg,Bordeaux,Lille,Rennes,Reims"),
    country: "France",
    phones: list("+33 1 99 00 ## ##,+33 6 39 98 ## ##"),
    companyEnds: list("SA,SARL,SAS,et Fils"),
  },
  "es-ES": {
    first: list("Hugo,Martín,Lucas,Mateo,Leo,Daniel,Alejandro,Pablo,Álvaro,Adrián,Lucía,Sofía,Martina,María,Julia,Paula,Valeria,Emma,Inés,Carmen"),
    last: list(
      "García,Rodríguez,González,Fernández,López,Martínez,Sánchez,Pérez,Gómez,Martín,Jiménez,Ruiz,Hernández,Díaz,Moreno,Muñoz,Álvarez,Romero,Alonso,Gutiérrez",
    ),
    cities: list("Madrid,Barcelona,Valencia,Sevilla,Zaragoza,Málaga,Murcia,Palma,Bilbao,Alicante,Córdoba,Valladolid"),
    country: "España",
    phones: list("+34 000 ### ###"),
    companyEnds: list("S.L.,S.A.,Hermanos,y Cía"),
  },
};
export const COMPANY_WORDS = list("Acorn,Anvil,Birch,Cedar,Copper,Dovetail,Harbor,Juniper,Lantern,Maple,North,Orchard,Quartz,River,Summit,Willow");
export const WORDS = list(
  "amber,bench,cedar,dowel,ember,fern,grain,hinge,ivory,joint,knot,lathe,maple,nickel,oak,plane,quartz,resin,slate,tenon,umber,vise,walnut,yarrow",
);
