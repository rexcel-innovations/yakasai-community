// Draft text for every page, written only from facts in docs/PROJECT_PLAN.md.
// What is still missing is listed in editorNotes, which the public never sees.

type SeedPage = {
  slug: string;
  titleEn: string;
  titleHa: string;
  summaryEn: string;
  summaryHa: string;
  bodyEn: string;
  bodyHa: string;
  editorNotes?: string;
};

export const PAGES: SeedPage[] = [
  {
    slug: "history",
    titleEn: "History and heritage",
    titleHa: "Tarihi da al'adu",
    summaryEn: "Where the name may come from, and how one settlement became two wards.",
    summaryHa: "Asalin sunan, da yadda unguwa ɗaya ta zama biyu.",
    bodyEn: `## How Yakasai got its name

Three accounts are told. None has been confirmed, so they are recorded side by side.

- **The Bagauda settlers.** This account links the first families to the settlers who came with Bagauda.
- **The Kwararrafawa chant.** This account takes the name from a chant of the Kwararrafawa.
- **The Jukun farewell.** This account takes the name from a Jukun word of farewell.

## Two wards from one

In the days of the Jangali and Haraji taxes, the population of Yakasai grew. To make collection workable it was split into two wards, Yakasai A and Yakasai B. Each still has its own Ward Head and its own boundaries.

## The colonial period

Shahuchi Special Primary School was established by the British colonial administration around 1927. It is still a public primary school today.`,
    bodyHa: `## Yadda Yakasai ta samo sunanta

Ana ba da labarai uku. Babu wanda aka tabbatar, don haka an rubuta su tare.

- **Mutanen Bagauda.** Wannan labari ya danganta iyalan farko da mutanen da suka zo tare da Bagauda.
- **Waƙar Kwararrafawa.** Wannan labari ya ce sunan ya fito ne daga waƙar Kwararrafawa.
- **Bankwanan Jukunawa.** Wannan labari ya ce sunan ya fito ne daga kalmar bankwana ta Jukunawa.

## Unguwa ɗaya ta zama biyu

A zamanin karɓar harajin Jangali da Haraji, yawan mutanen Yakasai ya ƙaru. Domin sauƙaƙa karɓar haraji, aka raba ta gida biyu, Yakasai A da Yakasai B. Har yanzu kowace tana da Mai Unguwa da iyakokinta.

## Zamanin mulkin mallaka

Gwamnatin mulkin mallaka ta Birtaniya ta kafa Makarantar Firamare ta Shahuchi kusan shekarar 1927. Har yanzu makarantar gwamnati ce.`,
    editorNotes: `Still needed:
- The full text and source of each of the three founding accounts. The plan names them but does not tell them.
- Emir Karofi's era: dates and what happened in Yakasai.
- Yakasai's role in the Emirate.
- The year of the split into A and B.
- Dates for a timeline.`,
  },
  {
    slug: "geography",
    titleEn: "Geography and map",
    titleHa: "Wuri da taswira",
    summaryEn: "Two wards and eight sub-areas in Kano Municipal.",
    summaryHa: "Unguwanni biyu da ƙananan wurare takwas a Ƙaramar Hukumar Birnin Kano.",
    bodyEn: `Yakasai is in Kano Municipal Local Government Area. It has more than 3,000 housing units in two wards, Yakasai A and Yakasai B.

## Sub-areas

- Yar Sarkin
- Kan Tudu
- Gyanawa
- Kurna
- Sabuwar Unguwa
- Rimin Kilishi
- Batakulki
- Hauren Balago`,
    bodyHa: `Yakasai tana cikin Ƙaramar Hukumar Birnin Kano. Tana da gidaje fiye da 3,000 a unguwanni biyu, Yakasai A da Yakasai B.

## Ƙananan wurare

- Yar Sarkin
- Kan Tudu
- Gyanawa
- Kurna
- Sabuwar Unguwa
- Rimin Kilishi
- Batakulki
- Hauren Balago`,
    editorNotes: `Still needed:
- Verified coordinates for the boundaries, neighbouring areas and landmarks. The interactive map waits for these.
- Which sub-areas belong to Ward A and which to Ward B.
- The correct Hausa spelling of each sub-area, for example 'Yar Sarkin.`,
  },
  {
    slug: "governance",
    titleEn: "Governance and leadership",
    titleHa: "Shugabanci",
    summaryEn: "Two Ward Heads and one elected councillor serve Yakasai.",
    summaryHa: "Masu Unguwa biyu da kansila ɗaya zaɓaɓɓe ke yi wa Yakasai hidima.",
    bodyEn: `## Traditional leadership

Each of the two wards, Yakasai A and Yakasai B, has a Ward Head and defined boundaries.

## Elected leadership

One councillor represents Yakasai on the Kano Municipal Local Government Council. The councillor is elected every four years.`,
    bodyHa: `## Shugabancin gargajiya

Kowace unguwa, Yakasai A da Yakasai B, tana da Mai Unguwa da iyakokinta.

## Shugabancin zaɓe

Kansila ɗaya ne ke wakiltar Yakasai a Majalisar Ƙaramar Hukumar Birnin Kano. Ana zaɓensa duk bayan shekara huɗu.`,
    editorNotes: `Still needed:
- The name of the Ward Head of Yakasai A.
- Confirmation of the Ward Head of Yakasai B.
- The lineage of both, and the list of past Ward Heads.
- The current councillor and past councillors.
- Check the councillor's term of office: local government tenure is set by state law.`,
  },
  {
    slug: "titles",
    titleEn: "Traditional title holders",
    titleHa: "Masu sarautar gargajiya",
    summaryEn: "Sons of Yakasai who hold titles in the Kano Emirate.",
    summaryHa: "'Ya'yan Yakasai masu riƙe da sarauta a Masarautar Kano.",
    bodyEn: `Several titles in the Kano Emirate are held by people from Yakasai. Each profile below was agreed with the title holder.`,
    bodyHa: `Mutanen Yakasai suna riƙe da sarautu da dama a Masarautar Kano. An amince da kowane bayani tare da mai sarautar.`,
    editorNotes: `Still needed: consent, a short profile and a photo for each of the six title holders in the inventory, and any others.`,
  },
  {
    slug: "islamic-scholarship",
    titleEn: "Islamic scholarship",
    titleHa: "Ilimin addinin Musulunci",
    summaryEn: "The Qur'anic and Islamiyya schools of Yakasai, past and present.",
    summaryHa: "Makarantun Allo da na Islamiyya na Yakasai, na da da na yanzu.",
    bodyEn: `Children in Yakasai have long learned the Qur'an in the Makarantar Allo, the slate schools led by a malam. The Islamiyya schools teach alongside them.`,
    bodyHa: `Yaran Yakasai sun daɗe suna koyon Alƙur'ani a Makarantun Allo, ƙarƙashin jagorancin malamai. Makarantun Islamiyya suna koyarwa tare da su.`,
    editorNotes: `Still needed:
- Which Qur'anic schools are still open, and roughly when each began.
- Profiles of renowned malamai, with consent from them or their families.
- A short account of the Tsangaya tradition in Yakasai.`,
  },
  {
    slug: "mosques",
    titleEn: "Mosques",
    titleHa: "Masallatai",
    summaryEn: "The mosques of Yakasai.",
    summaryHa: "Masallatan Yakasai.",
    bodyEn: `This list is still growing. If a mosque is missing, use "Suggest a correction" at the bottom of the page.`,
    bodyHa: `Ana ci gaba da ƙara wannan jerin. Idan babu wani masallaci, yi amfani da "Ba da shawarar gyara" a ƙasan shafin.`,
    editorNotes: `Still needed: location, Imam (with consent) and history of each mosque, and which hold Friday prayers.`,
  },
  {
    slug: "education",
    titleEn: "Education",
    titleHa: "Ilimi",
    summaryEn: "Public, private and community schools, two of them free for Yakasai children.",
    summaryHa: "Makarantun gwamnati, masu zaman kansu da na al'umma, biyu daga cikinsu kyauta ga yaran Yakasai.",
    bodyEn: `## Two schools with full scholarships

**H&M Girls Science College** gives resident girls of Yakasai and its environs a full scholarship for six years of secondary school.

**Jalli Model Primary School** gives boys and girls of Yakasai and its environs a full scholarship for six years of primary school.`,
    bodyHa: `## Makarantu biyu masu cikakken tallafi

**H&M Girls Science College** tana ba 'yan mata mazauna Yakasai da kewaye cikakken tallafin karatu na shekaru shida na sakandare.

**Jalli Model Primary School** tana ba yara maza da mata na Yakasai da kewaye cikakken tallafin karatu na shekaru shida na firamare.`,
    editorNotes: `Still needed: the address, contact and classes of each school, and how to apply for the two scholarships (dates, criteria, forms).`,
  },
  {
    slug: "health",
    titleEn: "Health",
    titleHa: "Lafiya",
    summaryEn: "Two community-owned clinics, and what to do in an emergency.",
    summaryHa: "Asibitoci biyu mallakar al'umma, da abin da za a yi a lokacin gaggawa.",
    bodyEn: `## In an emergency

Call **112**, the national emergency number. It is free from any phone.

## Community clinics

Yakasai Zumunta Clinic and Zubairiyya Clinic are primary healthcare centres owned by the community. The State and Local Governments support them.

Yakasai also has several patent medicine stores, chemists and drug stores.`,
    bodyHa: `## A lokacin gaggawa

Kira **112**, lambar gaggawa ta ƙasa. Kyauta ce daga kowace waya.

## Asibitocin al'umma

Yakasai Zumunta Clinic da Zubairiyya Clinic cibiyoyin lafiya ne na matakin farko, mallakar al'umma. Gwamnatin Jiha da ta Ƙaramar Hukuma suna tallafa musu.

Akwai kuma shagunan magani da dama a Yakasai.`,
    editorNotes: `Still needed:
- Services, opening hours and contacts of both clinics.
- Immunisation, antenatal and outreach days.
- Referral hospitals.
- Test that 112 connects from Yakasai, and add any Kano State emergency lines.`,
  },
  {
    slug: "economy",
    titleEn: "Economy and Kasuwar Rimi",
    titleHa: "Tattalin arziki da Kasuwar Rimi",
    summaryEn: "An ancient market, and the trades that grew around it.",
    summaryHa: "Tsohuwar kasuwa, da sana'o'in da suka taso a kewayenta.",
    bodyEn: `## Kasuwar Rimi

Kasuwar Rimi is an ancient market. People come for:

- Groceries, foodstuff and vegetables
- Spices
- Beauty products
- Home decoration and other home essentials

Daily trade runs into tens of millions of naira.

## Trades

Yakasai is also known for its tailors, adire makers, bricklayers, builders and contractors.`,
    bodyHa: `## Kasuwar Rimi

Kasuwar Rimi tsohuwar kasuwa ce. Mutane suna zuwa don sayen:

- Kayan abinci da kayan lambu
- Kayan yaji
- Kayan kwalliya
- Kayan ado da sauran kayan gida

Cinikin kowace rana yana kaiwa miliyoyin naira goma-goma.

## Sana'o'i

An kuma san Yakasai da ɗinki, yin adire, gini da kwangila.`,
    editorNotes: `Still needed: the market's history, its sections and opening days, its leadership, and a source for the daily trade figure.`,
  },
  {
    slug: "notable-people",
    titleEn: "Notable people",
    titleHa: "Fitattun mutane",
    summaryEn: "Business leaders, scholars, professionals and public servants from Yakasai.",
    summaryHa: "'Yan kasuwa, malamai, ƙwararru da ma'aikatan gwamnati daga Yakasai.",
    bodyEn: `Each profile was agreed with the person, or with the family of someone who has died. Public office holders are listed by office and years served, whatever their party.`,
    bodyHa: `An amince da kowane bayani tare da mutumin, ko iyalan wanda ya rasu. Ana jera masu muƙamin gwamnati bisa ofishinsu da shekarun hidimarsu, ko wace jam'iyya suke.`,
    editorNotes: `Still needed: consent and a short profile for everyone in the inventory. Check each public office again on the day of publication.`,
  },
  {
    slug: "development",
    titleEn: "Community development",
    titleHa: "Ci gaban al'umma",
    summaryEn: "The Yakasai Zumunta Development Association and its projects.",
    summaryHa: "Ƙungiyar Ci Gaban Yakasai Zumunta da ayyukanta.",
    bodyEn: `## Yakasai Zumunta Development Association

The association brings together most of the community's prominent members. It has two committees.

- **The Elders Committee**, led by a Chairman.
- **The Executive Committee**, led by a Chairman, with a Secretary and other officers.

## Y-GIGA

The Yakasai Community General Information Gathering project is part of Vision 2030. A group of young people and other community members leads it. Only combined figures from the register are ever made public.`,
    bodyHa: `## Ƙungiyar Ci Gaban Yakasai Zumunta

Ƙungiyar ta haɗa yawancin fitattun mutanen al'umma. Tana da kwamitoci biyu.

- **Kwamitin Dattawa**, ƙarƙashin jagorancin Shugaba.
- **Kwamitin Zartarwa**, ƙarƙashin jagorancin Shugaba, tare da Sakatare da sauran jami'ai.

## Y-GIGA

Shirin tattara bayanan al'ummar Yakasai yana cikin Vision 2030. Wasu matasa da sauran 'yan al'umma ne ke jagorantarsa. Jimillar alƙaluma kaɗai ake bayyanawa ga jama'a.`,
    editorNotes: `Still needed: the association's aims, its officers (with consent), meeting days, how to join or contribute, and its projects with cost and results.`,
  },
  {
    slug: "gallery",
    titleEn: "Gallery",
    titleHa: "Hotuna",
    summaryEn: "Photos and videos of Yakasai, old and new.",
    summaryHa: "Hotuna da bidiyon Yakasai, na da da na yanzu.",
    bodyEn: `Do you have old photos of Yakasai? Tell us through the contact page what they show and when they were taken.`,
    bodyHa: `Kuna da tsofaffin hotunan Yakasai? Ku sanar da mu ta shafin tuntuɓa abin da suke nunawa da lokacin da aka ɗauke su.`,
    editorNotes: `Still needed: the photos, each with a caption, a date and the agreement of the people shown. Upload them in the admin area under Gallery.`,
  },
  {
    slug: "contact",
    titleEn: "Contact",
    titleHa: "Tuntuɓe mu",
    summaryEn: "Write to the team behind this site.",
    summaryHa: "Rubuta wa masu kula da wannan shafi.",
    bodyEn: `In an emergency, call **112**. Messages sent here are not read around the clock.`,
    bodyHa: `A lokacin gaggawa, kira **112**. Ba a karanta saƙonnin nan a kowane lokaci.`,
    editorNotes: `Still needed: the association's office address, phone, email, social media and the WhatsApp channel link.`,
  },
  {
    slug: "privacy",
    titleEn: "Privacy policy",
    titleHa: "Manufar sirri",
    summaryEn: "What we collect, why, who sees it, and your rights.",
    summaryHa: "Abin da muke tattarawa, dalili, wanda yake gani, da haƙƙinku.",
    bodyEn: `## What we collect

When a student registers with YAKSA we ask for their name, gender, date of birth, address, school and class, and a phone number. For anyone in school or under 18, we also ask for a parent or guardian's name and phone number. A photo is optional.

When you write to us, we keep your name, your contact and your message.

When you offer to mentor, we keep your name, gender, phone number, email, work and field. When a member asks for a mentor or registers for an event, we keep the request, and whether they attended.

YAKSA also holds answers people gave to the Y-GIGA forms about pupils, students, graduates, workers, businesses and artisans in Yakasai.

## Why

YAKSA uses registrations to confirm who qualifies for membership, issue member IDs and plan support such as tutorials and exam help. It also uses the phone number and email to tell people the result of a registration, and to send members news such as meetings and exam support. Messages about school pupils and anyone under 18 go to the parent or guardian. It uses mentor details to match students with mentors, and the Y-GIGA answers to plan for the community.

## Who sees it

- The YAKSA President, Secretary and Board of Trustees can open member records. So can Rexcel Innovations, the technical partner that runs the system for the associations. Every time a record is opened or the list is exported, it is logged.
- Member photos are seen only by those same people.
- The President, the Secretary and Rexcel Innovations can open the Y-GIGA answers and the mentorship requests.
- A mentor's name, work and phone number are given to the student they are matched with. If the student is under 18, the phone number goes to the parent or guardian instead.
- Termii delivers our SMS and WhatsApp messages, and our email provider delivers our emails. They receive the phone number or email address and the text of the message.
- Officers at an event see the names and member numbers of those who registered.
- Gallery photos are published only when everyone recognisable in them agreed.
- We never publish a child's name, phone number, address or school. A child's photo appears in the gallery only if the parent or guardian agreed.
- The QR code on a member card shows only that the card is valid and the member number.

## Children

A parent or guardian registers anyone in pre-school, primary or secondary school, and anyone under 18. They must give their consent.

## Your rights

Under the Nigeria Data Protection Act 2023 you can ask to see your record, correct it, or have it deleted. You can also withdraw your consent. Write to us through the contact page.

To stop news messages, sign in and choose "Stop messages", or ask a YAKSA officer.

## Cookies

We use a cookie to remember your language, and another to keep you signed in. We do not use advertising or tracking cookies.

We count how many times each public page is opened each day, and how many of those began a visit. We do not keep who opened it, their internet address or their device.

If you open the map, your browser downloads the map pictures from OpenStreetMap, which then sees your internet address.`,
    bodyHa: `## Abin da muke tattarawa

Idan ɗalibi ya yi rajista da YAKSA, muna tambayar suna, jinsi, ranar haihuwa, adireshi, makaranta da aji, da lambar waya. Ga wanda yake makaranta ko bai kai shekara 18 ba, muna kuma tambayar suna da lambar wayar iyaye ko mai kula da shi. Hoto ba dole ba ne.

Idan kun rubuto mana, muna adana sunanku, hanyar tuntuɓarku da saƙonku.

Idan kun yi tayin zama jagora, muna adana sunanku, jinsi, lambar waya, imel, aiki da fanni. Idan memba ya nemi jagora ko ya yi rajistar taro, muna adana buƙatar, da ko ya halarta.

YAKSA kuma tana riƙe da amsoshin da mutane suka bayar a fom ɗin Y-GIGA game da yara 'yan makaranta, ɗalibai, waɗanda suka kammala karatu, ma'aikata, 'yan kasuwa da masu sana'a a Yakasai.

## Dalili

YAKSA tana amfani da rajistar ne domin tabbatar da wanda ya cancanta, ba da lambar memba, da tsara tallafi kamar darussa da taimakon jarabawa. Tana kuma amfani da lambar waya da imel domin sanar da sakamakon rajista, da aika wa mambobi labarai kamar taruka da taimakon jarabawa. Saƙonni game da 'yan makaranta da waɗanda ba su kai shekara 18 ba suna zuwa ga iyaye ko mai kula. Tana amfani da bayanan jagorori domin haɗa su da ɗalibai, da amsoshin Y-GIGA domin tsara ayyukan al'umma.

## Wanda yake gani

- Shugaban YAKSA, Sakatare da Kwamitin Amintattu suna iya buɗe bayanan mambobi. Haka ma Rexcel Innovations, abokin aikin fasaha da ke tafiyar da tsarin ga ƙungiyoyin. Ana rubuta duk lokacin da aka buɗe bayani ko aka fitar da jerin.
- Waɗannan mutanen ne kaɗai ke ganin hotunan mambobi.
- Shugaba, Sakatare da Rexcel Innovations suna iya buɗe amsoshin Y-GIGA da buƙatun neman jagora.
- Ana ba da sunan jagora, aikinsa da lambar wayarsa ga ɗalibin da aka haɗa shi da shi. Idan ɗalibin bai kai shekara 18 ba, iyaye ko mai kula da shi ake ba lambar wayar.
- Termii ne ke isar da saƙonninmu na SMS da WhatsApp, kuma kamfanin imel ɗinmu ne ke isar da imel. Suna karɓar lambar waya ko adireshin imel da rubutun saƙon.
- Jami'an taro suna ganin sunaye da lambobin memba na waɗanda suka yi rajista.
- Ana wallafa hotuna ne kawai idan duk wanda ake iya ganewa a ciki ya amince.
- Ba ma taɓa wallafa sunan yaro, lambar wayarsa, adireshinsa ko makarantarsa. Hoton yaro yana fitowa ne kawai idan iyayensa ko mai kula da shi sun amince.
- Lambar QR ta katin memba tana nuna cewa katin yana aiki da lambar memba kaɗai.

## Yara

Iyaye ko mai kula ne ke yi wa duk wanda yake nazare, firamare ko sakandare rajista, da duk wanda bai kai shekara 18 ba. Dole su ba da izini.

## Haƙƙinku

A ƙarƙashin Dokar Kare Bayanai ta Nijeriya ta 2023, kuna iya neman ganin bayananku, gyara su, ko a goge su. Kuna kuma iya janye izininku. Rubuto mana ta shafin tuntuɓa.

Domin dakatar da saƙonnin labarai, shiga asusunka ka zaɓi "Dakatar da saƙonni", ko ka gaya wa jami'in YAKSA.

## Kukis

Muna amfani da kuki domin tuna harshenku, da wani domin ku ci gaba da kasancewa a ciki. Ba ma amfani da kukis na talla ko bin diddigi.

Muna ƙirga sau nawa ake buɗe kowane shafi a rana, da sau nawa aka fara ziyara. Ba ma adana wanda ya buɗe shafin, adireshinsa na intanet ko na'urarsa.

Idan kun buɗe taswira, na'urarku tana sauke hotunan taswirar daga OpenStreetMap, wanda zai ga adireshin intanet ɗinku.`,
    editorNotes: `Draft only. Before launch:
- A lawyer or the Nigeria Data Protection Commission must check it.
- Confirm that the people in the Y-GIGA forms, and the guardians of the children in them, agreed to YAKSA keeping the answers.
- Name the data protection lead and how to reach them.
- Set how long records are kept, in the admin under "Old records". Then copy the sentences shown there into this policy, in both languages.`,
  },
  {
    slug: "yaksa/about",
    titleEn: "About YAKSA",
    titleHa: "Game da YAKSA",
    summaryEn: "The Yakasai Students Association.",
    summaryHa: "Ƙungiyar Ɗaliban Yakasai.",
    bodyEn: `YAKSA is the Yakasai Students Association. It is for students who were born in Yakasai and live there, from pre-school to postgraduate level.

An Executive Council (EXCO), headed by a President, runs the association. A Board of Trustees advises and oversees it.

The YAKSA constitution sets the union dues. They are paid offline to the association.`,
    bodyHa: `YAKSA ita ce Ƙungiyar Ɗaliban Yakasai. Ta ɗaliban da aka haifa a Yakasai ne kuma suke zaune a can, tun daga nazare har zuwa digiri na gaba.

Majalisar Zartarwa (EXCO), ƙarƙashin Shugaba, ce ke tafiyar da ƙungiyar. Kwamitin Amintattu yana ba da shawara da sa ido.

Kundin tsarin mulkin YAKSA ne ke ƙayyade kuɗin ƙungiya. Ana biya kai tsaye ga ƙungiyar, ba ta intanet ba.`,
    editorNotes: `Still needed: founding year, founders, aims, motto, logo, and the constitution as a PDF.`,
  },
  {
    slug: "yaksa/history",
    titleEn: "History of YAKSA",
    titleHa: "Tarihin YAKSA",
    summaryEn: "The milestones of the association.",
    summaryHa: "Muhimman matakan ƙungiyar.",
    bodyEn: "",
    bodyHa: "",
    editorNotes: `Nothing has been supplied yet. Needed: founding, constitutional amendments, the creation of the Board of Trustees, and major events, each with a date.`,
  },
  {
    slug: "yaksa/leadership",
    titleEn: "Leadership today",
    titleHa: "Shugabanni na yanzu",
    summaryEn: "The Executive Council that runs YAKSA.",
    summaryHa: "Majalisar Zartarwa da ke tafiyar da YAKSA.",
    bodyEn: `The Executive Council is headed by a President, who works with the other elected officers.`,
    bodyHa: `Shugaba ne ke jagorantar Majalisar Zartarwa, tare da sauran zaɓaɓɓun jami'ai.`,
    editorNotes: `Still needed: the name, office and consent of each EXCO member, and how to reach them.`,
  },
  {
    slug: "yaksa/past-leaders",
    titleEn: "Past leaders",
    titleHa: "Tsofaffin shugabanni",
    summaryEn: "Former Presidents and Secretaries of YAKSA.",
    summaryHa: "Tsofaffin Shugabanni da Sakatarorin YAKSA.",
    bodyEn: `Past Presidents and Secretaries go on to serve on the Board of Trustees.`,
    bodyHa: `Tsofaffin Shugabanni da Sakatarori suna ci gaba da hidima a Kwamitin Amintattu.`,
    editorNotes: `Still needed: every past President and Secretary with years in office, school at the time, where they are now, and consent.`,
  },
  {
    slug: "yaksa/trustees",
    titleEn: "Board of Trustees",
    titleHa: "Kwamitin Amintattu",
    summaryEn: "Advises, oversees and prepares the next leaders.",
    summaryHa: "Yana ba da shawara, sa ido da horar da shugabannin gobe.",
    bodyEn: `The Board advises and oversees the association, grooms future leaders and connects elders with the youth.

## Who sits on it

- Past Presidents and Secretaries of YAKSA
- Members who led students' unions in tertiary institutions across Nigeria and contested for YAKSA office
- Previous members of the Executive Council

## Who chairs it

Under the constitution, the eldest past President present at a meeting is its Chairman. A less engaged member runs the Board day to day.`,
    bodyHa: `Kwamitin yana ba da shawara da sa ido kan ƙungiyar, yana horar da shugabannin gobe, kuma yana haɗa dattawa da matasa.

## Mambobinsa

- Tsofaffin Shugabanni da Sakatarorin YAKSA
- Mambobin da suka jagoranci ƙungiyoyin ɗalibai a manyan makarantun Nijeriya kuma suka tsaya takara a YAKSA
- Tsofaffin 'yan Majalisar Zartarwa

## Wanda yake jagoranta

A kundin tsarin mulki, tsohon Shugaban da ya fi shekaru a cikin mahalarta taro shi ne Shugaban taron. Wani mamba da ba shi da ayyuka da yawa ne ke tafiyar da harkokin yau da kullum.`,
    editorNotes: `Check the wording against the constitution. Still needed: the current members, with consent.`,
  },
  {
    slug: "yaksa/projects",
    titleEn: "Projects and impact",
    titleHa: "Ayyuka da tasirinsu",
    summaryEn: "What YAKSA has done, what it cost and who it helped.",
    summaryHa: "Abin da YAKSA ta yi, kuɗinsa, da waɗanda suka amfana.",
    bodyEn: "",
    bodyHa: "",
    editorNotes: `Add each project under Projects: year, cost, funders, beneficiaries. The plan mentions tutorials, exam fee support, JAMB and WAEC registration help, career talks, sports, sanitation and Ramadan feeding as examples. Confirm which took place.`,
  },
  {
    slug: "yaksa/achievements",
    titleEn: "Achievements",
    titleHa: "Nasarori",
    summaryEn: "Awards, scholarships and firsts by Yakasai students.",
    summaryHa: "Lambobin yabo, tallafin karatu da nasarorin farko na ɗaliban Yakasai.",
    bodyEn: "",
    bodyHa: "",
    editorNotes: `Nothing has been supplied yet. Needed: student awards, scholarships won, and firsts (first PhD, first doctor, first engineer), each with consent.`,
  },
];
