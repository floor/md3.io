// The records the music examples show, each with its own cover (./photo-urls.ts) and the length of its songs, in seconds.
// An album is in one example only, so no two pages show the same shelf (test/place-screens.test.ts).
import { coverUrl } from './photo-urls';

interface Album { artist: string; year: number; cover: string; songs?: Record<string, number> }

const ALBUMS: Record<string, Album> = {
  'Abbey Road': { artist: 'The Beatles', year: 1969, cover: 'GBR/1960/a469adfb-495e-4881-8405-a4572b924a7e.jpeg', songs: { 'Come Together': 255, Something: 179, "Octopus's Garden": 168, 'Here Comes the Sun': 191 } },
  Plantasia: { artist: 'Mort Garson', year: 1976, cover: 'CAN/1970/18f2742e-e816-405d-9ed0-26e77422bfa0.jpg', songs: { 'Symphony for a Spider Plant': 161, "Baby's Tears Blues": 181, 'Ode to an African Violet': 238, 'Rhapsody in Green': 205 } },
  'At Last!': { artist: 'Etta James', year: 1960, cover: 'USA/1960/af18561f-1660-459e-aac2-f4587545c142.jpg', songs: { 'A Sunday Kind of Love': 194, 'I Just Want to Make Love to You': 185, 'At Last': 178, 'Stormy Weather': 187 } },
  Cyclorama: { artist: 'Polo & Pan', year: 2021, cover: 'FRA/2020/d53efc93-4b78-4333-8732-0362cf8dbb6e.jpg', songs: { Magic: 408, Bilboquet: 195, Artemis: 156, 'Peter Pan': 238 } },
  Thriller: { artist: 'Michael Jackson', year: 1982, cover: 'USA/1980/4c06b3d1-ffbb-4616-9b34-3758a64a51f9.jpg', songs: { 'Baby Be Mine': 260, 'The Girl Is Mine': 221, 'Billie Jean': 292, 'P.Y.T.': 239 } },
  'Tropical Dandy': { artist: 'Haruomi Hosono', year: 1975, cover: 'JPN/1970/a6c0bbc9-ef0d-402f-afda-acb0c1d50205.jpg', songs: { 'Hurricane Dorothy': 336, 'Pekin Duck': 187, 'Hyō Ryū Ki': 186, 'Honey Moon': 153 } },
  Discovery: { artist: 'Daft Punk', year: 2001, cover: 'FRA/2000/388a4ee8-8045-46cf-9e02-4e504934d350.jpeg', songs: { 'One More Time': 320, Aerodynamic: 207, 'Harder, Better, Faster, Stronger': 224, 'Something About Us': 232 } },
  'Bryter Layter': { artist: 'Nick Drake', year: 1971, cover: 'GBR/1970/8f03737f-609e-49fa-8c98-e782bce6ca06.jpg', songs: { 'Hazey Jane II': 226, 'Bryter Layter': 204, Fly: 178, 'Poor Boy': 367 } },
  'Ziggy Stardust': { artist: 'David Bowie', year: 1972, cover: 'GBR/1970/952c9976-1137-4b4f-96da-e0b10cde33d6.jpeg', songs: { 'Moonage Daydream': 280, Starman: 254, 'Lady Stardust': 201, 'Ziggy Stardust': 193 } },
  'Miriam Makeba': { artist: 'Miriam Makeba', year: 1960, cover: 'ZAF/1960/5bd91b92-0c33-46bd-b77b-e4616752b4a0.jpg', songs: { 'The Retreat Song': 156, 'The Click Song': 157, 'House of the Rising Sun': 120, 'One More Dance': 163 } },
  'The Reminder': { artist: 'Feist', year: 2007, cover: 'CAN/2000/23bfa668-b24c-4a03-84ff-e9935dc8e8ae.jpg', songs: { 'I Feel It All': 219, 'My Moon My Man': 228, 'The Limit to Your Love': 261, '1234': 183 } },
  'Nuova Napoli': { artist: 'Nu Guinea', year: 2018, cover: 'ITA/2010/07632486-38c1-45f7-b0e0-65046e3476d3.jpg', songs: { 'Je Vulesse': 288, 'Disco Sole': 263, 'Dodje Facce': 262, "Parev' Ajere": 273 } },
  "Let's Dance": { artist: 'David Bowie', year: 1983, cover: 'GBR/1980/5e34aef2-b533-4e48-9c96-9d8f196c629c.jpeg', songs: { 'Modern Love': 239, 'China Girl': 258, "Let's Dance": 250, 'Shake It': 227 } },
  'Tom Tom Club': { artist: 'Tom Tom Club', year: 1981, cover: 'USA/1980/cddacfaf-2e3e-43b3-987a-0e3417fca7f8.jpeg', songs: { 'Wordy Rappinghood': 387, 'Genius of Love': 334, 'As Above, So Below': 323, 'Under the Boardwalk': 346 } },
  'Solo Piano': { artist: 'Gonzales', year: 2004, cover: 'CAN/2000/e68c9b4a-33c9-49df-8978-fdbc9387db10.jpeg', songs: { Manifesto: 188, Oregano: 84, Basmati: 90, 'Salon Salloon': 125 } },
  'Moon Safari': { artist: 'Air', year: 1998, cover: 'FRA/1990/95515412-aa85-4671-8aba-b6d08fd2694a.jpg', songs: { "La femme d'argent": 429, 'Sexy Boy': 298, Remember: 154, 'Kelly Watch the Stars': 225 } },
  'Rubber Soul': { artist: 'The Beatles', year: 1965, cover: 'GBR/1960/82198f15-a6b6-40f5-8717-d7012e1613b0.jpg', songs: { 'Drive My Car': 150, Michelle: 162, 'In My Life': 149 } },
  'Os Mutantes': { artist: 'Os Mutantes', year: 1968, cover: 'BRA/1960/6ee236b8-50f9-4529-b1fe-47d42892e9ba.jpg', songs: { 'Panis et Circenses': 218, 'A Minha Menina': 173 } },
  'Hunky Dory': { artist: 'David Bowie', year: 1971, cover: 'GBR/1970/faf09ae2-03f0-46ae-bc0d-e74958247fed.jpg', songs: { Changes: 218, 'Life on Mars?': 234 } },
  'Super Biton': { artist: 'Super Biton de Ségou', year: 1977, cover: 'MLI/1970/744a2f40-b602-486b-910e-08a15428c3ff.jpeg', songs: { Nyeleni: 536 } },
  Homework: { artist: 'Daft Punk', year: 1997, cover: 'FRA/1990/d94315f1-0eed-4052-b626-339dd52b0f5b.jpg', songs: { 'Around the World': 429 } },
  'Las Mosquitas': { artist: 'Las Mosquitas', year: 1965, cover: 'ARG/1960/81fb14a7-5576-47a6-baa8-b9593d6fed60.jpg', songs: { Tembleque: 138 } },
  'Talkie Walkie': { artist: 'Air', year: 2004, cover: 'FRA/2000/aa22421e-5d2e-4c93-aa31-01e866c35006.jpg', songs: { 'Alone in Kyoto': 289 } },
  'Room on Fire': { artist: 'The Strokes', year: 2003, cover: 'USA/2000/eee93631-6d0f-466a-a5aa-e6364b120702.jpg', songs: { '12:51': 153 } },
  Rules: { artist: 'The Whitest Boy Alive', year: 2009, cover: 'DEU/2000/4b65d8b9-50d6-4475-a224-e70806f1089b.jpeg', songs: { Courage: 262 } },
  'Cold Fact': { artist: 'Rodriguez', year: 1970, cover: 'USA/1970/234ec7b9-ac8c-4145-9922-d3910753241d.jpeg', songs: { 'Sugar Man': 229 } },
  'Gal Costa': { artist: 'Gal Costa', year: 1969, cover: 'BRA/1960/34603233-0dd2-4a92-ad2b-d2ee940558f2.jpg', songs: { 'Não Identificado': 199 } },
  'Step in the Arena': { artist: 'Gang Starr', year: 1990, cover: 'USA/1990/a025bab6-1a23-4e31-a440-cd5bd576c224.png', songs: { 'Check the Technique': 233 } },
  'From Nubia to Cairo': { artist: 'Ali Hassan Kuban', year: 1989, cover: 'SDN/1980/dac3ede3-c9fe-4b6f-9c31-6efa0df3fc83.jpeg', songs: { Mabruk: 392 } },
  'Expreso Rítmico': { artist: 'Ricardo Eddy Martínez', year: 1978, cover: 'CUB/1970/4304981b-c31d-4872-8779-63687caa74c7_1.jpg', songs: { 'Este Tumbao': 221 } },
  'Previsão do Tempo': { artist: 'Marcos Valle', year: 1973, cover: 'BRA/1970/2d721a70-fe63-4306-aa91-d8210c89ba58.jpg', songs: { Mentira: 222 } },
  'Sound of Silver': { artist: 'LCD Soundsystem', year: 2007, cover: 'USA/2000/8f457d69-bf91-41cb-96c7-25410a9cc3c2.jpg', songs: { 'Someone Great': 385 } },
  America: { artist: 'America', year: 1971, cover: 'USA/1970/567f0d31-66e0-4b08-9ba2-348990fd24b2_1.jpg' },
  'Björk': { artist: 'Björk', year: 1977, cover: 'ISL/1970/8af2c49f-f51b-483d-b433-818ec325da44.jpeg' },
  Cantar: { artist: 'Gal Costa', year: 1974, cover: 'BRA/1970/637cbe9f-65ac-4405-b833-b02f430086a7.jpg' },
  'Father of the Bride': { artist: 'Vampire Weekend', year: 2019, cover: 'USA/2010/55b8a5ff-4158-4279-b4cb-e4b544c66d2f.jpeg' },
  Garra: { artist: 'Marcos Valle', year: 1971, cover: 'BRA/1970/0e09a52b-f3a4-46d3-9f01-9766df8e62fe.jpg' },
  Kadriko: { artist: 'Collage', year: 1974, cover: 'EST/1970/7bfcb735-cc4e-427f-976f-6f90067dde4b.jpg' },
  'Mr. Blue': { artist: 'The Fleetwoods', year: 1959, cover: 'USA/1950/5c9d9ad2-e0c1-4c02-9ec5-53daa2d791ea.jpeg' },
  On: { artist: 'Altın Gün', year: 2018, cover: 'NLD/2010/8f57e31a-6a6a-4750-bc6b-59eaa31820be.jpg' },
  Peperina: { artist: 'Serú Girán', year: 1981, cover: 'ARG/1980/33acf640-46cc-4556-892a-737826d0e9ac.jpg' },
  'Plant Music': { artist: 'Baroque Bouquet', year: 1976, cover: 'USA/1970/ae467fb3-db85-4174-9c96-0d62439b64fe.jpg' },
  Ram: { artist: 'Paul & Linda McCartney', year: 1971, cover: 'GBR/1970/1b0deded-b108-44f5-875e-1c58a06ff0c4.jpg' },
  Taaritt: { artist: 'Mamman Sani', year: 1985, cover: 'NER/1980/707fdf03-aacb-4bd9-a4c8-7cc23bb8e785.jpeg' },
  'OK Computer': { artist: 'Radiohead', year: 1997, cover: 'GBR/1990/f0196a53-8b46-4640-af3e-ca62adb3816d.jpeg', songs: { 'No Surprises': 229 } },
  'Nilsson Schmilsson': { artist: 'Harry Nilsson', year: 1971, cover: 'USA/1970/a016b07b-2dd9-4e32-bf95-7e30380c2fe3.jpeg', songs: { Coconut: 229 } },
  'Happier Than Ever': { artist: 'Billie Eilish', year: 2021, cover: 'USA/2020/8cd9044d-27fe-4631-a58d-ebaad0044a0b.jpg', songs: { 'Billie Bossa Nova': 196 } },
  'The Story of Simon Simopath': { artist: 'Nirvana', year: 1967, cover: 'GBR/1960/558cafd7-3272-4fbb-ab78-ff482d6854d6.jpg', songs: { 'Pentecost Hotel': 188 } },
  'Silk & Soul': { artist: 'Nina Simone', year: 1967, cover: 'USA/1960/27b02211-511c-403e-9e4f-71942cbc7c6a.jpg', songs: { Cherish: 201 } },
  'Crying Laughing Loving Lying': { artist: 'Labi Siffre', year: 1972, cover: 'GBR/1970/bc90d241-05a2-4f69-9386-7fce734dddf2.jpg', songs: { 'Cannock Chase': 243 } },
  Play: { artist: 'Moby', year: 1999, cover: 'USA/1990/0207d74a-6265-49eb-b44a-2b3e793767dc.jpg', songs: { 'Natural Blues': 182 } },
  'Hello Nasty': { artist: 'Beastie Boys', year: 1998, cover: 'USA/1990/5b4e63fa-4881-4bce-ae81-c4e99fedbd35.jpeg', songs: { Intergalactic: 231 } },
  'Les Demoiselles de Rochefort': { artist: 'Michel Legrand', year: 1967, cover: 'FRA/1960/71f8edcd-4829-4460-a1e6-5e4054a3a98a.jpg' },
  'Gift of the Tortoise': { artist: 'Ladysmith Black Mambazo', year: 1994, cover: 'ZAF/1990/e49a6908-0eed-452a-9ada-37dfc2bbe6ec_1.jpg' },
  'Urban Hymns': { artist: 'The Verve', year: 1997, cover: 'GBR/1990/538a92a6-e5a0-4bb5-9fdb-a5f40cbfc901.jpeg' },
  Debut: { artist: 'Björk', year: 1993, cover: 'ISL/1990/9451eb39-2734-42b1-bf4c-d61ea5d3ff03.jpg' },
  'Goodbye Yellow Brick Road': { artist: 'Elton John', year: 1973, cover: 'GBR/1970/e0c6e8d9-2b92-4042-9584-81e1f42337f8.jpeg' },
  'A Night at the Opera': { artist: 'Queen', year: 1975, cover: 'GBR/1970/31687831-f8e6-4094-b213-9aa8011d8476.jpeg', songs: { "You're My Best Friend": 172, 'Seaside Rendezvous': 136, 'Love of My Life': 219, 'Bohemian Rhapsody': 356 } },
  Canyons: { artist: 'Young Gun Silver Fox', year: 2020, cover: 'USA/2020/8da57c41-b1e7-4f3e-8af1-0d5a0e90fa20.jpg', songs: { Kids: 187, 'Who Needs Words': 210, 'Long Distance Love Affair': 270, 'Just for Kicks': 182 } },
  'Mambo!': { artist: 'Yma Sumac', year: 1954, cover: 'PER/1950/4c1e2e82-3bc3-44b7-8acb-949ba461632b.jpg', songs: { 'Bo Mambo': 201, 'Chicken Talk': 184, Gopher: 140, 'Indian Carnival': 125 } },
  'Electric Warrior': { artist: 'T. Rex', year: 1971, cover: 'GBR/1970/260ccf4b-27a7-4516-a490-c7e52be8ac12_1.jpg', songs: { 'Mambo Sun': 219, 'Cosmic Dancer': 268, Jeepster: 252, 'Get It On': 265 } },
  'Son of My Father': { artist: 'Giorgio Moroder', year: 1972, cover: 'ITA/1970/ac0e67ab-5213-41fc-a74f-de30c95068ed.jpeg', songs: { 'Son of My Father': 225, Automation: 253, Tears: 142, 'London Traffic': 219 } },
  "You Don't Mess Around with Jim": { artist: 'Jim Croce', year: 1972, cover: 'USA/1970/e728cde9-43ff-417d-9903-088643d07836.jpeg', songs: { 'Time in a Bottle': 147 } },
  Scraps: { artist: 'NRBQ', year: 1972, cover: 'GBR/1970/39ee0d10-9665-443a-9704-d25e15dfcf2b.jpeg', songs: { 'Do You Feel It?': 171 } },
  'Their Satanic Majesties Request': { artist: 'The Rolling Stones', year: 1967, cover: 'GBR/1960/636bb740-6312-4097-9581-6214ddf9982b_1.jpg', songs: { "She's a Rainbow": 253 } },
  'McCartney II': { artist: 'Paul McCartney', year: 1980, cover: 'GBR/1980/dc6a1b06-7de6-4354-961f-6d221d342888.jpeg', songs: { 'Check My Machine': 351 } },
  'The Velvet Underground & Nico': { artist: 'The Velvet Underground', year: 1967, cover: 'USA/1960/e0f61cca-29f2-4d0d-8e27-60575fd10c9a.jpeg', songs: { 'Sunday Morning': 175 } },
  'Ananda Shankar': { artist: 'Ananda Shankar', year: 1970, cover: 'IND/1970/c5557f58-71c8-4c9b-9b8d-124ec25a1f82.jpg', songs: { 'Light My Fire': 214 } },
  'Sheet Music': { artist: '10cc', year: 1974, cover: 'GBR/1970/e3321118-a510-4633-999f-18cc13465b7b.jpg', songs: { 'Baron Samedi': 226 } },
  'Sandinista!': { artist: 'The Clash', year: 1980, cover: 'GBR/1980/21304a3e-8bf3-4a1a-a83a-1dab47037723_1.jpg', songs: { 'The Magnificent Seven': 334 } },
  'Wangaratta Wahine': { artist: 'Captain Matchbox Whoopee Band', year: 1974, cover: 'AUS/1970/ddc33a02-c7b9-4273-be3f-345f4355b9bc.jpeg', songs: { 'Wangaratta Wahine': 353 } },
  'Songs of Love and Praise': { artist: 'Nirvana', year: 1972, cover: 'GBR/1970/06443bbb-cf17-4acf-a316-2fe14b9729d8.jpg', songs: { 'Rainbow Chaser': 178 } },
  'Françoise Hardy': { artist: 'Françoise Hardy', year: 1962, cover: 'FRA/1960/b8959b7e-df56-44a0-8ff9-0fc20f119a27.jpg', songs: { "Le temps de l'amour": 145 } },
  'Porque Te Vas': { artist: 'Jeanette', year: 1976, cover: 'ESP/1970/903d9d8b-d1ae-425d-886b-24381c3377c3.jpeg', songs: { 'Porque Te Vas': 203 } },
  'The Lost Theremin Album': { artist: 'Clara Rockmore', year: 1975, cover: 'LTU/1970/231e7333-8b6b-498e-8b31-c4d27115a037.jpg', songs: { Summertime: 170 } },
  'Nel Blu Dipinto di Blu': { artist: 'Domenico Modugno', year: 1958, cover: 'ITA/1950/9a42e2b5-5ff4-43e4-a52c-5d2e8f0b23c0.jpeg', songs: { 'Nel Blu Dipinto di Blu': 217 } },
  'É Proibido Fumar': { artist: 'Roberto Carlos', year: 1964, cover: 'BRA/1960/411e29d4-471f-42d5-a809-55cead16d21d.jpg', songs: { 'O Calhambeque': 136, Rosinha: 165 } },
  Imagine: { artist: 'John Lennon', year: 1971, cover: 'GBR/1970/0e029173-1b34-4492-8ed3-a1e89e7d47eb_1.jpg', songs: { Imagine: 184, 'Jealous Guy': 257 } },
  'Déjà Vu': { artist: 'Crosby, Stills, Nash & Young', year: 1970, cover: 'USA/1970/c3d141ee-5f03-4e5a-bdfb-e5ed03f237fa.jpg', songs: { 'Carry On': 267, Helpless: 217 } },
  'Arthur Verocai': { artist: 'Arthur Verocai', year: 1972, cover: 'BRA/1970/4f18087b-2853-4354-9f73-b0368228bf46_1.jpg', songs: { Caboclo: 172, 'Na Boca do Sol': 173 } },
  "Mensah's African Rhythms": { artist: 'E.T. Mensah', year: 1969, cover: 'GHA/1960/31577ad2-fec2-44ef-b1e9-40be4fae09a8.jpg', songs: { 'Day by Day': 165, 'Señorita': 187 } },
  'Origin of Forms': { artist: 'The Diasonics', year: 2022, cover: 'RUS/2020/c92a19fa-d9ec-4a76-8846-61917c6d91c6.jpg', songs: { Gurami: 252, Andromeda: 200 } },
  'Sonhos e Memórias': { artist: 'Erasmo Carlos', year: 1972, cover: 'BRA/1970/39368c3a-5846-4a9b-baa6-7ee4e9ec1f55.jpg', songs: { Grilos: 179, 'Meu Mar': 262 } },
  'Chinese Banquet': { artist: 'FOLK9', year: 2018, cover: 'THA/2010/c0ec3226-d19e-46c6-b065-02361a450101.jpg', songs: { 'The Waiter': 191, Sunglasses: 236 } },
  'Indo Arabic Variations': { artist: 'Baligh Hamdi & Magid Khan', year: 1980, cover: 'EGY/1980/58abf890-6e1c-450e-962f-448173f1d7d2.jpeg', songs: { Sahara: 296, Lahore: 367 } },
  'Goodnight Vienna': { artist: 'Ringo Starr', year: 1974, cover: 'GBR/1970/eb359398-438c-4e61-8333-d9a38f517b27.jpeg', songs: { 'No No Song': 153, 'Call Me': 244 } },
  'Eartha Kitt': { artist: 'Eartha Kitt', year: 1953, cover: 'USA/1950/2dcab123-5817-4f5b-8ab5-49ee5898adb6.jpeg', songs: { "C'est Si Bon": 182 } },
  'Pic-Nic': { artist: 'Pic-Nic', year: 1968, cover: 'ESP/1960/18aeaada-846b-4378-bc62-bddb4013cec9.jpg', songs: { 'Cállate Niña': 213 } },
  Sumut: { artist: 'Sume', year: 1973, cover: 'GRL/1970/70b4c35c-b92b-4412-8ce3-7bdc10660983.jpeg', songs: { Uro: 194 } },
  Krishnanda: { artist: 'Pedro Santos', year: 1968, cover: 'BRA/1960/3ac85c0d-5a65-483a-b059-70b498c6b652.jpg', songs: { 'Água Viva': 123 } },
};

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** An album by its title, its cover large for a card or a player, small for a row. */
export function albumOf(title: string) {
  const found = ALBUMS[title];
  if (!found) throw new Error(`No album called ${title} (src/shared/albums.ts)`);
  return { title, artist: found.artist, year: found.year, songs: Object.entries(found.songs ?? {}), large: coverUrl(found.cover), small: coverUrl(found.cover, 'small') };
}

/** A song, by its title and its album's. */
export function trackOf(title: string, on: string) {
  const album = albumOf(on), length = album.songs.find(([song]) => song === title)?.[1];
  if (length === undefined) throw new Error(`No song called ${title} on ${on} (src/shared/albums.ts)`);
  return { title, artist: album.artist, album: on, length, large: album.large, small: album.small };
}
