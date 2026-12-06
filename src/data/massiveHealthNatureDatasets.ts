/**
 * Massive Pre-Trained Health, Nature, Ecology, Science & Multilingual Greetings Dataset
 * Compiled directly into the from-scratch Doctorian Local CPU Neural Model and
 * packaged inside the downloadable admin database model artifact.
 */

export type PreferredDatasetStyle =
  | 'nature_narrative'
  | 'direct_fact'
  | 'urgent_triage'
  | 'pharmacist_consult'
  | 'lifestyle_coaching'
  | 'clinician_differential'
  | 'clinical_education';

export interface MassiveDatasetEntry {
  id: string;
  topic: string;
  category: string;
  keywords: string[];
  preferredStyle?: PreferredDatasetStyle;
  directAnswer?: string;
  summary: string;
  practicalGuidance: string;
  cautions: string;
  realWorldExample?: string;
  followUpQuestion?: string;
}

export interface GlobalGreetingProfile {
  id: string;
  language: string;
  region: string;
  triggers: string[];
  morningReplies: string[];
  generalReplies: string[];
  farewellReplies: string[];
  howAreYouReplies: string[];
}

export const GLOBAL_GREETING_PROFILES: GlobalGreetingProfile[] = [
  {
    id: 'greet-en-casual',
    language: 'English (Casual & Warm)',
    region: 'Global',
    triggers: ['hi', 'hey', 'hello', 'yo', 'sup', 'whats up', "what's up", 'howdy', 'hola amigos', 'good day', 'hiya'],
    morningReplies: [
      'Good morning! Great to connect with you. Whether you want to check a symptom, ask about a medicine, or explore something about nature and how the body works, I am ready right here on your device.',
      'Morning! Hope your day is starting off calmly. What health, wellness, or nature question is on your mind today?'
    ],
    generalReplies: [
      'Hey there! Nice to chat with you. You can ask me anything about health, medicines, nature, science, nutrition, or even how a symptom feels in plain words.',
      'Hello! I am listening and ready on your device CPU. Would you like to talk through a health question, look into nature and ecology, or check vitals or medication safety?',
      'Hi! Good to see you here. Tell me what you are curious about today — from everyday medical care to plants, climate, and how the human body works.'
    ],
    farewellReplies: [
      'Take care of yourself today! Feel free to come back anytime a health or nature question pops up.',
      'Goodbye for now — stay well, drink enough clean water, and reach out whenever you need anything.'
    ],
    howAreYouReplies: [
      'I am running smoothly on your device processor and ready to help! More importantly, how are you feeling physically and mentally today?',
      'Doing well and learning fast! How is your energy and health holding up today?'
    ]
  },
  {
    id: 'greet-en-time',
    language: 'English (Time-Aware)',
    region: 'Global',
    triggers: ['good morning', 'good afternoon', 'good evening', 'good night', 'morning', 'afternoon', 'evening'],
    morningReplies: [
      'Good morning! Wishing you a steady, energized day ahead. How are you feeling this morning, and what can we explore together?',
      'A very good morning to you. If you are checking morning vitals, medications, or planning healthy habits for today, just share what you need.'
    ],
    generalReplies: [
      'Good afternoon! Hope your day is going smoothly. What health, clinical, or nature question can I help unpack for you?',
      'Good evening! Winding down or checking something late in the day? I am right here to help with symptoms, sleep, medicines, or science and nature questions.'
    ],
    farewellReplies: [
      'Wishing you restful sleep and good recovery tonight. Reach out anytime if anything changes.',
      'Have a peaceful evening and take care of yourself.'
    ],
    howAreYouReplies: [
      'All systems are sharp and ready right here on your device. How has your day been feeling so far?'
    ]
  },
  {
    id: 'greet-luganda',
    language: 'Luganda',
    region: 'Central Uganda',
    triggers: ['oli otya', 'oli otya nnyo', 'gyebaleko', 'wasuze otya', 'wasuze otya nnyo', 'osibye otya', 'osiibye otya', 'webale', 'sula bulungi', 'mirembe'],
    morningReplies: [
      'Wasuze otya nnyo! Ndi bulungi nnyo, era nsanyuse okukusanga leero. Buli kibuuzo kyonna ku bulamu, eddagala, oba ebikwata ku butonde bw’ensi, mbuulira tukiyiseemu wamu.',
      'Gyebaleko era wasuze otya! Obulamu bwo leero buli butya? Nsobola okukuyamba mu Luganda oba mu Lungereza ku bulwadde, emmere ennungi, n’obutonde.'
    ],
    generalReplies: [
      'Oli otya! Ndi Doctorian AI akolera ku ssimu oba kompyuta yo. Mbuulira eky’okwogerako leero — oba obulamu bwo, eddagala, oba ebibuuzo ku butonde bw’ensi.',
      'Osiibye otya! Nsanyuse okwogera naawe. Owulira otya mu mubiri gwo leero?'
    ],
    farewellReplies: [
      'Webale nnyo! Weegendereze era nywa amazzi amalungi agafumbiddwa. Bwe wabaawo ekikweraliikiriza ku bulamu bwo, dda wano essaawa yonna.',
      'Sula bulungi era weewummule bulungi!'
    ],
    howAreYouReplies: [
      'Ndi bulungi nnyo, webale kubuuza! Ggwe owulira otya leero — obulamu bwo buli bulungi?'
    ]
  },
  {
    id: 'greet-swahili',
    language: 'Kiswahili',
    region: 'East Africa',
    triggers: ['jambo', 'hujambo', 'habari', 'habari gani', 'habari za asubuhi', 'habari za mchana', 'habari za jioni', 'mambo', 'shikamoo', 'asante', 'kwaheri', 'mzima'],
    morningReplies: [
      'Habari za asubuhi! Natumai umeamka salama. Niko hapa kukusaidia kuhusu afya yako, dawa, lishe, au hata maswali kuhusu mazingira na asili.',
      'Sabalkheri na hujambo! Unaendeleaje leo asubuhi?'
    ],
    generalReplies: [
      'Hujambo! Nzuri sana kukutana nawe hapa. Unaweza kuniuliza lolote kuhusu dalili za ugonjwa, vipimo, dawa, au mazingira na viumbe hai.',
      'Marahaba! Habari za leo? Niambie nini kipo akilini mwako kuhusu afya au mazingira nikusaidie kwa lugha rahisi.'
    ],
    farewellReplies: [
      'Asante sana na uwe na siku njema! Kumbuka kunywa maji safi na kupumzika vizuri.',
      'Kwaheri kwa sasa — rudi muda wowote unapohitaji ushauri wa kiafya.'
    ],
    howAreYouReplies: [
      'Niko salama kabisa na tayari kukusaidia! Wewe je, unajisikiaje leo?'
    ]
  },
  {
    id: 'greet-runyankole-rukiga',
    language: 'Runyankole / Rukiga',
    region: 'Western Uganda',
    triggers: ['agandi', 'oraire ota', 'osibire ota', 'osiibire ota', 'webale munonga', 'kasingye'],
    morningReplies: [
      'Oraire ota! Ndi gye munonga. Oine eki okwenda kubuuza aha magara gaawe, emibazi, nari ebikwatiraine n’obuhangwa?',
      'Agandi! Oraire gye? Twakushemerererwa kukuhwera omu Runyankole nari Orungyereza.'
    ],
    generalReplies: [
      'Agandi, osibire ota! Ndi hoona aha CPU y’ekyoma kyawe. Mbwenu noohurira ota omu mubiri gwawe erizooba?'
    ],
    farewellReplies: [
      'Webale munonga! Oreebe gye amagara gaawe kandi ogarukye obwire bwona.'
    ],
    howAreYouReplies: [
      'Ndi gye munonga, webale kubuuza! Iwe amagara gaawe gari gata erizooba?'
    ]
  },
  {
    id: 'greet-acholi-langi',
    language: 'Acholi / Lango (Luo)',
    region: 'Northern Uganda',
    triggers: ['kop ango', 'itye maber', 'ibuto maber', 'itye aber', 'ibuto aber', 'iriyo aber', 'apwoyo', 'but maber'],
    morningReplies: [
      'Ibuto maber! An atye maber tutwal. Lok ango ma itye kwede ikom yotkom, yat, onyo lobo ki kwo me piny tin?'
    ],
    generalReplies: [
      'Kop ango! Itye maber? Atwero konyi ikom yotkom, yat ma myero imat, onyo penyo moo keken ikom piny ki cwec.',
      'Iriyo aber! Piny tye nining kunu, ki yotkommi tye maber?'
    ],
    farewellReplies: [
      'Apwoyo matek! Gwok yotkommi maber dok idwog cawa moo keken ka imito kony.'
    ],
    howAreYouReplies: [
      'An atye maber, apwoyo! In mono iwi komi tye nining tin?'
    ]
  },
  {
    id: 'greet-iteso-uganda-more',
    language: 'Ateso / Lusoga / Lugbara / Rutooro / Rukonjo / Samia / Karamojong',
    region: 'Uganda Regional',
    triggers: ['yoga', 'ejokona', 'iboi biai', 'kodheyo', 'asizu', 'mi mi maber', 'bwakire', 'wasingya', 'orio', 'alakara', 'awadifo', 'mata', 'ejok'],
    morningReplies: [
      'Yoga / Kodheyo / Bwakire / Asizu! Greetings in your local Ugandan language. I am glad to welcome you — tell me what is on your mind today regarding health, family care, or nature.'
    ],
    generalReplies: [
      'Ejokona / Mirembe / Asizu! Warm greetings to you. You can speak comfortably in your local tongue or English and ask me about symptoms, medicines, nutrition, or the natural world.'
    ],
    farewellReplies: [
      'Alakara / Eyalama / Awadifo / Wasingya! Stay safe, drink clean water, and check back anytime.'
    ],
    howAreYouReplies: [
      'Things are running steadily on your device CPU — thank you for asking! How are you feeling today?'
    ]
  },
  {
    id: 'greet-french',
    language: 'French',
    region: 'Global / Francophone Africa',
    triggers: ['bonjour', 'bonsoir', 'salut', 'coucou', 'comment allez vous', 'comment vas tu', 'ca va', 'ça va', 'merci', 'au revoir'],
    morningReplies: [
      'Bonjour ! Ravi de vous retrouver. Je fonctionne directement sur votre appareil pour vous aider en santé, nutrition, médicaments ou sciences de la nature. Comment puis-je vous aider aujourd’hui ?'
    ],
    generalReplies: [
      'Bonjour et bienvenue ! Vous pouvez me poser des questions sur vos symptômes, vos traitements, ou même sur l’écologie et la nature. De quoi souhaitez-vous parler ?',
      'Bonsoir ! Je suis prêt à vous écouter en toute confidentialité sur votre appareil. Quelle question vous amène ce soir ?'
    ],
    farewellReplies: [
      'Merci et prenez bien soin de vous ! Revenez quand vous le souhaitez.'
    ],
    howAreYouReplies: [
      'Tout fonctionne parfaitement sur votre processeur local ! Et vous, comment vous sentez-vous aujourd’hui ?'
    ]
  },
  {
    id: 'greet-arabic',
    language: 'Arabic',
    region: 'Global / MENA / East Africa',
    triggers: ['salam', 'assalamu alaikum', 'as-salamu alaykum', 'salaam', 'marhaba', 'ahlan', 'sabah al khayr', 'masa al khayr', 'kayfa haluk', 'shukran'],
    morningReplies: [
      'Wa alaykum as-salam wa sabah al-khayr! Welcome — feel free to ask anything about clinical symptoms, medications, nature, or general wellness.'
    ],
    generalReplies: [
      'As-salamu alaykum and marhaba! It is wonderful to connect with you. How are you feeling today, and what topic would you like to explore?'
    ],
    farewellReplies: [
      'Shukran, and wishing you good health and peace! Come back anytime you need guidance.'
    ],
    howAreYouReplies: [
      'Alhamdulillah, running smoothly right on your device CPU! How is your health and energy today?'
    ]
  },
  {
    id: 'greet-spanish-horn-congo',
    language: 'Spanish / Kinyarwanda / Lingala / Somali / Amharic',
    region: 'Global & East/Central Africa',
    triggers: ['hola', 'buenos dias', 'buenas tardes', 'buenas noches', 'como estas', 'muraho', 'amakuru', 'mwaramutse', 'mbote', 'sango nini', 'iska warran', 'subax wanaagsan', 'selam', 'endemin'],
    morningReplies: [
      'Mwaramutse / Buenos días / Subax wanaagsan / Selam! Warm greetings — tell me how you are feeling today or what health or nature topic you want to learn about.'
    ],
    generalReplies: [
      'Muraho / Mbote / Hola / Iska warran! I am Doctorian AI, running right on your device. Feel free to ask about medical symptoms, medicines, nutrition, science, or nature.'
    ],
    farewellReplies: [
      'Stay well and take care! I am always here on your device whenever another question comes up.'
    ],
    howAreYouReplies: [
      'I am doing great and ready to reason through anything with you! How are you feeling today?'
    ]
  }
];

export const MASSIVE_HEALTH_NATURE_DATASETS: MassiveDatasetEntry[] = [
  // =========================================================================
  // 1. NATURE, ECOLOGY, BOTANY, CLIMATE & PLANETARY HEALTH (25+ TOPICS)
  // =========================================================================
  {
    id: 'nature-photosynthesis-oxygen',
    topic: 'Photosynthesis, Forests & How Plants Sustain Human Breathing',
    category: 'Nature & Ecology',
    preferredStyle: 'nature_narrative',
    keywords: ['photosynthesis', 'plants', 'trees', 'oxygen', 'chlorophyll', 'carbon dioxide', 'leaves', 'forest', 'nature', 'respiration'],
    directAnswer: 'Plants convert sunlight, water, and carbon dioxide into glucose and release the oxygen humans and animals breathe.',
    summary:
      'In nature, green leaves act like solar-powered chemical kitchens. Using chlorophyll inside chloroplasts, plants capture sunlight to split water pulled from their roots and combine it with carbon dioxide from the air, building sugars for growth and releasing pure oxygen gas back into the atmosphere.',
    practicalGuidance:
      'Every healthy mature tree cools nearby air through leaf transpiration, traps fine airborne dust that irritates human lungs, and anchors soil against mudslides. Protecting native trees around homesteads and clinics directly improves air quality and shade comfort.',
    cautions:
      'Note that at night without sunlight plants pause photosynthesis and gently respire small amounts of carbon dioxide like other living cells, though indoor houseplants still pose no oxygen danger in normal ventilated rooms.',
    realWorldExample: 'Think of tropical forests like Mabira or the Congo Basin as giant terrestrial lungs recycling moisture, rainfall, and oxygen across East Africa.'
  },
  {
    id: 'nature-rainforest-disease-ecology',
    topic: 'Rainforests, Wetlands & How Ecosystems Shape Infectious Disease',
    category: 'Nature & Ecology',
    preferredStyle: 'nature_narrative',
    keywords: ['rainforest', 'deforestation', 'wetland', 'wetlands', 'papyrus', 'swamp', 'ecosystem', 'biodiversity', 'zoonotic', 'spillover', 'nature'],
    directAnswer: 'Intact forests and papyrus wetlands filter water, stabilize local weather, and buffer humans from zoonotic disease spillover.',
    summary:
      'Natural ecosystems and human medicine are deeply intertwined through One Health. Papyrus wetlands naturally trap sediments, heavy metals, and sewage microbes before water enters lakes, while deep forests keep wildlife pathogens safely buffered away from villages.',
    practicalGuidance:
      'When forests are cleared abruptly or wetlands drained, flooded stagnant puddles multiply malaria-carrying Anopheles mosquitoes, and stressed bats or rodents move closer to farms and livestock — increasing outbreaks like Ebola, Marburg, Rift Valley fever, or diarrheal disease.',
    cautions:
      'Avoid draining natural swamps for bare pits that collect stagnant rainwater, and never handle dead wild animals or bats found near forest edges.',
    realWorldExample: 'Protecting Lake Victoria papyrus buffer zones lowers water treatment costs downstream and preserves fish breeding nurseries.'
  },
  {
    id: 'nature-water-cycle-watershed',
    topic: 'The Water Cycle, Springs, Rainwater & Safe Drinking Water',
    category: 'Nature & Ecology',
    preferredStyle: 'nature_narrative',
    keywords: ['water cycle', 'rain', 'rainfall', 'evaporation', 'condensation', 'river', 'lake', 'spring', 'borehole', 'sodis', 'boil water', 'drinking water'],
    directAnswer: 'Solar heat evaporates surface water into clouds that fall as rain, replenishing rivers, groundwater boreholes, and springs.',
    summary:
      'Earth continually recycles freshwater through evaporation, cloud condensation, rainfall, and groundwater infiltration through soil and rock strata. Yet even clear-looking spring or rainwater can pick up bacteria, Giardia cysts, or chemical runoff between sky and cup.',
    practicalGuidance:
      'To keep family drinking water biologically safe, bring clear water to a rolling boil for at least 1 minute, use chlorine tablets properly, or leave clear plastic PET bottles in bright direct sunlight for 6 hours (SODIS solar UV disinfection) when fuel is scarce.',
    cautions:
      'Store treated water in narrow-necked covered containers with a tap or clean ladle rather than dipping cups by hand, and inspect pit latrines so they sit downhill at least 30 meters away from springs or shallow wells.',
    realWorldExample: 'Soil acts like a slow natural sand filter: deforested hillsides lose water rapidly as muddy flash floods instead of soaking calmly into underground aquifers.'
  },
  {
    id: 'nature-soil-microbiome-agriculture',
    topic: 'Soil Life, Composting & Nutrient-Rich Food Systems',
    category: 'Nature & Ecology',
    preferredStyle: 'nature_narrative',
    keywords: ['soil', 'compost', 'mulching', 'earthworm', 'nitrogen', 'legumes', 'agriculture', 'farming', 'fertilizer', 'organic', 'erosion'],
    directAnswer: 'Living soil full of fungi, bacteria, and earthworms cycles plant nutrients naturally and grows more mineral-dense food.',
    summary:
      'A single handful of healthy dark topsoil holds billions of beneficial microbes and mycorrhizal fungal threads that trade water and phosphorus with plant roots. Legume crops such as beans, groundnuts, and soya host Rhizobium bacteria on their roots that pull nitrogen gas straight from air into the soil.',
    practicalGuidance:
      'Mulching gardens with dry grass, rotating grains with beans, and composting kitchen scraps reduces topsoil erosion during heavy rains while lowering synthetic chemical runoff into drinking streams.',
    cautions:
      'Never apply raw fresh animal or human waste directly onto leafy vegetables eaten uncooked — allow hot composting to break down pathogens first, and wash farm produce thoroughly with clean safe water.',
    realWorldExample: 'Intercropping maize with climbing beans feeds both the household protein supply and the soil microbes underneath.'
  },
  {
    id: 'nature-bees-pollinators',
    topic: 'Bees, Pollinators & Global Food Security',
    category: 'Nature & Ecology',
    preferredStyle: 'nature_narrative',
    keywords: ['bee', 'bees', 'pollinator', 'pollination', 'honey', 'flower', 'flowers', 'crops', 'biodiversity', 'insects', 'pesticide'],
    directAnswer: 'Bees and wild pollinators fertilize most flowering fruits, vegetables, and oilseeds that supply essential human micronutrients.',
    summary:
      'Every time a honeybee or butterfly dusts pollen from blossom to blossom while sipping nectar, it enables avocados, passion fruits, pumpkins, beans, mangoes, and coffee to set seeds and fruit. Without pollinators, diets quickly lose key vitamins A, C, and folate.',
    practicalGuidance:
      'Planting diverse native flowering shrubs and avoiding broad-spectrum insecticide spraying during midday bloom protects both pollinator colonies and family fruit harvests.',
    cautions:
      'If someone is stung by a bee, scrape the stinger sideways gently with a card edge rather than squeezing a venom sac, and seek emergency adrenaline/epinephrine care immediately if lip swelling, hives, or wheezing develops. Also never feed raw honey to infants under 12 months old due to botulism risk.'
  },
  {
    id: 'nature-climate-heatstroke',
    topic: 'Climate Heat, Thermoregulation, Heat Exhaustion & Heatstroke',
    category: 'Nature & Ecology',
    preferredStyle: 'urgent_triage',
    keywords: ['heat', 'heatwave', 'climate', 'climate change', 'sunstroke', 'heatstroke', 'heat exhaustion', 'sweating', 'hot weather', 'sun'],
    directAnswer: 'Sweating cools the body by evaporation, but extreme heat and dehydration can overwhelm cooling and trigger life-threatening heatstroke.',
    summary:
      'Your brain’s hypothalamus defends a narrow internal core temperature near 37°C by widening skin blood vessels and evaporating sweat. When humid hot weather or strenuous outdoor work outpaces fluid replacement, heat exhaustion (heavy sweating, cramps, nausea, dizziness) can progress to true heatstroke (>40°C with confusion or collapse).',
    practicalGuidance:
      'Shift heavy digging or field labor to early morning or late afternoon, take shaded breaks every 30 minutes, drink cool water with electrolytes regularly, and wear light breathable cotton clothing.',
    cautions:
      'Heatstroke with confusion, slurred speech, hot dry or drenched skin, seizures, or collapse is a medical emergency: move the person into shade immediately, strip excess clothing, pour cool water over skin while fanning aggressively (apply ice/wet cloths to neck, armpits, groin), and rush to hospital.'
  },
  {
    id: 'nature-air-quality-smoke',
    topic: 'Air Quality, Indoor Cooking Smoke & Lung Protection',
    category: 'Nature & Ecology',
    preferredStyle: 'lifestyle_coaching',
    keywords: ['air quality', 'air pollution', 'smoke', 'charcoal', 'firewood', 'pm2.5', 'clean cooking', 'ventilation', 'dust', 'asthma trigger'],
    directAnswer: 'Fine smoke particles (PM2.5) from unvented firewood or charcoal stoves penetrate deep into lungs and sharply raise pneumonia and heart risks.',
    summary:
      'Clean air is essential medicine. Burning solid wood, crop waste, or charcoal inside closed kitchens releases microscopic PM2.5 soot and carbon monoxide that scar small airways, double childhood pneumonia rates, and worsen adult COPD, cataracts, and blood pressure.',
    practicalGuidance:
      'Cook outdoors or in well-ventilated spaces with cross-breezes and chimneys, adopt improved fuel-efficient stoves, LPG, solar, or electric induction where accessible, and soak dry dirt floors before sweeping so children inhale less dust.',
    cautions:
      'Never burn a charcoal sigiri stove inside a closed bedroom or unventilated house overnight — invisible odorless carbon monoxide gas can cause fatal coma during sleep.'
  },
  {
    id: 'nature-rainy-season-ecology',
    topic: 'Rainy Season Shifts, Flooding & Waterborne Health Protection',
    category: 'Nature & Ecology',
    preferredStyle: 'lifestyle_coaching',
    keywords: ['rainy season', 'flood', 'flooding', 'mud', 'puddle', 'mosquito breeding', 'cholera season', 'weather'],
    directAnswer: 'Heavy rains overflow latrines and fill roadside puddles, surging malaria, cholera, typhoid, and leptospirosis risks unless drainage and water care tighten.',
    summary:
      'Seasonal rainfall transforms local disease patterns across tropical East Africa. Standing rainwater in discarded tires, tins, gutters, and footprints turns into Anopheles and Aedes mosquito nurseries within 7 days, while floodwaters wash fecal pathogens into shallow wells.',
    practicalGuidance:
      'Clear household drainage trenches weekly, empty open containers or cover water drums tightly, sleep under intact bed nets every night, and double-check that flood-exposed drinking water is boiled or chlorinated.',
    cautions:
      'Avoid walking barefoot through standing floodwater near animal pens or sewage drains, as cuts can invite bacterial infections and leptospirosis.'
  },
  {
    id: 'nature-oceans-lakes-oxygen',
    topic: 'Oceans, Freshwater Lakes & Global Oxygen-Carbon Balance',
    category: 'Nature & Ecology',
    preferredStyle: 'nature_narrative',
    keywords: ['ocean', 'oceans', 'sea', 'marine', 'coral', 'phytoplankton', 'algae', 'lake victoria', 'fish', 'freshwater', 'carbon cycle'],
    directAnswer: 'Microscopic ocean phytoplankton generate roughly half of Earth’s oxygen while absorbing massive amounts of carbon dioxide.',
    summary:
      'While forests get most of the credit for Earth’s air, drifting photosynthetic algae called phytoplankton across sunlit oceans produce around 50% of planetary oxygen and feed marine fisheries. Closer to home, healthy lakes regulate regional rainfall and deliver omega-3 fats and protein.',
    practicalGuidance:
      'Preventing plastic litter, agricultural fertilizer runoff, and industrial waste from washing into lakes stops choking algal blooms that starve fish of dissolved oxygen and ruin municipal water supplies.',
    cautions:
      'Bright green or blue-green scum blooms along still warm lake shores can release cyanotoxins — avoid drinking or swimming in visibly scummy green water.'
  },
  {
    id: 'nature-altitude-mountains',
    topic: 'Mountains, High Altitude Physiology & Acclimatization',
    category: 'Nature & Ecology',
    preferredStyle: 'nature_narrative',
    keywords: ['mountain', 'altitude', 'rwenzori', 'elgon', 'thin air', 'hypoxia', 'altitude sickness', 'climbing', 'highland'],
    directAnswer: 'At high mountain altitudes, lower barometric pressure reduces oxygen molecules per breath, requiring slow ascent so red blood cells can adapt.',
    summary:
      'Air percentage remains 21% oxygen on Mt. Rwenzori or Mt. Elgon, yet lower air pressure spreads those molecules farther apart. Within hours of ascending above 2,500 meters, breathing speeds up, kidneys adjust acid balance, and over days bone marrow releases erythropoietin (EPO) to make extra oxygen-carrying red blood cells.',
    practicalGuidance:
      'Ascend gradually once above 2,500–3,000 meters, drink plenty of fluids, eat light carbohydrates, and allow rest days so your lungs and blood pressure adapt smoothly.',
    cautions:
      'Worsening headache with vomiting, stumbling balance (HACE), or frothy cough and breathlessness at rest (HAPE) at high elevation demands immediate descent to lower altitude — never keep climbing higher.'
  },
  {
    id: 'nature-sunlight-vitamin-d',
    topic: 'Sunlight, Vitamin D Synthesis & Natural Circadian Rhythm',
    category: 'Nature & Ecology',
    preferredStyle: 'lifestyle_coaching',
    keywords: ['sunlight', 'sunshine', 'sun', 'vitamin d', 'circadian', 'morning sun', 'uv', 'bones', 'rickets'],
    directAnswer: 'Moderate UVB sunlight triggers Vitamin D production in skin for strong bones and immunity, while morning daylight sets your sleep clock.',
    summary:
      'Natural daylight acts as both a nutrient trigger and a master biological clock. UVB rays convert skin cholesterol precursors into Vitamin D3 (needed to absorb calcium and avoid rickets or osteoporosis), while bright morning light hitting retinal sensors shuts off daytime melatonin so sleep comes naturally 15 hours later.',
    practicalGuidance:
      'Aim for brief morning outdoor daylight exposure (10–25 minutes depending on skin melanin and sun intensity) alongside Vitamin D food sources like fatty fish and eggs.',
    cautions:
      'Protect eyes from harsh midday UV glare and avoid sunburn — babies under 6 months should stay out of direct harsh midday sun in gentle shade.'
  },
  // Evidence-Based Medicinal & Culinary Plants of Nature (Botany + Clinical Safety)
  {
    id: 'nature-plant-moringa',
    topic: 'Moringa (Moringa oleifera): Nutritional & Medicinal Botany',
    category: 'Nature & Ecology',
    preferredStyle: 'nature_narrative',
    keywords: ['moringa', 'drumstick tree', 'herbal', 'medicinal plant', 'leaves', 'plant nutrition', 'botany'],
    directAnswer: 'Moringa leaves are a nutrient-dense natural food rich in protein, iron, calcium, and vitamins A and C, best used as food rather than a standalone cure.',
    summary:
      'Known across Africa and Asia as a resilient drought-tolerant tree, Moringa oleifera packs impressive plant micronutrients: dried or cooked fresh leaves provide bioavailable calcium, vitamin C, beta-carotene, potassium, and dietary fiber that help fortify household nutrition.',
    practicalGuidance:
      'Add fresh cooked moringa leaves into stews or sprinkle small teaspoons of clean dried leaf powder into porridge or soup alongside beans and grains. Even crushed moringa seeds are traditionally studied for helping settle cloudy river silt before boiling and disinfection.',
    cautions:
      'Avoid moringa root bark extracts during pregnancy (they contain alkaloids that can trigger uterine contractions), and always monitor blood sugar closely if combining concentrated extracts with diabetes drugs or blood pressure pills.'
  },
  {
    id: 'nature-plant-ginger-garlic',
    topic: 'Ginger (Zingiber officinale) & Garlic (Allium sativum) in Nature & Health',
    category: 'Nature & Ecology',
    preferredStyle: 'pharmacist_consult',
    keywords: ['ginger', 'garlic', 'tangawizi', 'kitunguu saumu', 'nausea', 'sore throat', 'natural remedy', 'herbs'],
    directAnswer: 'Culinary ginger reliably eases mild nausea and morning sickness, while garlic offers mild heart-supportive sulfur compounds — both have bleeding-interaction limits.',
    summary:
      'Gingerol in fresh ginger root calms stomach motility and nausea signals safely at culinary doses, making ginger tea a respected comfort drink for motion sickness, mild viral colds, and pregnancy nausea. Allicin released when fresh garlic cloves are crushed has mild antimicrobial and blood-pressure supportive activity in whole diets.',
    practicalGuidance:
      'Steep sliced fresh ginger root in hot water with a spoon of honey (>1 year old) for soothing sore throats or settle queasy stomachs, and cook garlic into balanced whole meals rather than swallowing raw cloves on an empty stomach.',
    cautions:
      'Concentrated garlic supplements and high-dose ginger pills can thin blood and raise bleeding risk if taken with warfarin, aspirin, clopidogrel, or right before surgery. Never use garlic inside ears or on open skin burns.'
  },
  {
    id: 'nature-plant-aloe-neem-hibiscus',
    topic: 'Aloe Vera, Neem & Hibiscus: Benefits and Safety Boundaries',
    category: 'Nature & Ecology',
    preferredStyle: 'pharmacist_consult',
    keywords: ['aloe', 'aloe vera', 'neem', 'mwarobaini', 'hibiscus', 'sobolo', 'herbal tea', 'medicinal plants', 'herbs safety'],
    directAnswer: 'Clear Aloe inner gel soothes minor skin dryness, Hibiscus tea mildly supports hydration and blood pressure, while oral Neem bark/oil carries liver and child toxicity risks.',
    summary:
      'Nature offers remarkable bioactive molecules: pure inner Aloe vera gel cools mild superficial sun redness; crimson Hibiscus sabdariffa (sobolo/bissap) calyces are rich in anthocyanin antioxidants; and Azadirachta indica (Neem / mwarobaini) contains bitter insect-repelling compounds.',
    practicalGuidance:
      'Keep herbal preparations clearly separated between topical use and internal food teas. Use clean hibiscus flower infusions lightly sweetened as a refreshing antioxidant drink, and wash freshly cut aloe leaves thoroughly to drain away the bitter yellow latex sap underneath the green rind before touching skin.',
    cautions:
      'NEVER give concentrated neem oil or boiled unstandardized neem extracts orally to children or pregnant women — neem oil poisoning causes severe vomiting, liver injury, and seizures. Do not replace prescribed ACT antimalarials, insulin, or ART HIV therapy with herbal teas.'
  },
  {
    id: 'nature-wildlife-biodiversity',
    topic: 'Biodiversity, Food Webs & Why Protecting Species Protects Us',
    category: 'Nature & Ecology',
    preferredStyle: 'nature_narrative',
    keywords: ['biodiversity', 'wildlife', 'food web', 'extinction', 'species', 'animals', 'conservation', 'predators', 'owls', 'frogs', 'bats'],
    directAnswer: 'Balanced ecosystems rely on frogs, dragonflies, bats, and birds to naturally suppress mosquitoes, agricultural pests, and disease-carrying rodents.',
    summary:
      'Nature operates as an interlocking web where predators keep pest populations in check without poison. Insect-eating birds, frogs, and nocturnal insectivorous bats devour thousands of mosquitoes and crop moths every night, while owls and snakes naturally cap grain-destroying rats.',
    practicalGuidance:
      'Conserving hedgerows, ponds with native fish/frogs, and natural habitats keeps ecosystems balanced and provides a vast library of molecules from which modern medicines (like quinine, artemisinin, aspirin bark precursors, and antibiotics) were discovered.',
    cautions:
      'When observing wild habitats, keep respectful distance from wildlife burrows, stagnant snail zones, and primates or bats.'
  },
  {
    id: 'nature-fungal-decomposers-antibiotics',
    topic: 'Fungi, Decomposers & How Soil Moulds Gave Us Antibiotics',
    category: 'Nature & Ecology',
    preferredStyle: 'nature_narrative',
    keywords: ['fungi', 'mushroom', 'mushrooms', 'mold', 'mould', 'penicillin', 'decomposer', 'decompostion', 'nature cycle'],
    directAnswer: 'Forest fungi recycle dead leaves into living soil and naturally produce chemical defenses like penicillin that inspired life-saving antibiotics.',
    summary:
      'Without fungal decomposers and saprophytic bacteria breaking down fallen logs and dead leaves, forests would bury themselves under undecayed debris while locking away every nutrient. In microscopic soil warfare, Penicillium moulds evolved beta-lactam compounds to kill rival bacteria — giving humanity Alexander Fleming’s penicillin.',
    practicalGuidance:
      'Respect wild biodiversity and stick strictly to verified cultivated edible mushrooms from trusted growers when cooking.',
    cautions:
      'NEVER eat wild foraged mushrooms without expert mycological identification — deadly Amanita mushrooms look dangerously similar to edible field mushrooms and cause delayed irreversible liver failure.'
  },

  // =========================================================================
  // 2. COMPREHENSIVE CLINICAL SPECIALTIES (CARDIOLOGY, NEURO, RENAL, GI, ETC.)
  // =========================================================================
  {
    id: 'med-stroke-fast',
    topic: 'Stroke Warning Signs (FAST), Golden Hour & Emergency Care',
    category: 'Mental Health & Neurology',
    preferredStyle: 'urgent_triage',
    keywords: ['stroke', 'fast', 'face droop', 'arm weakness', 'slurred speech', 'sudden numbness', 'brain attack', 'paralysis'],
    directAnswer: 'Sudden face drooping, arm weakness, or slurred speech means a possible stroke — get to a hospital emergency unit immediately because every minute saves brain tissue.',
    summary:
      'An ischemic stroke (blocked brain artery) or hemorrhagic stroke (bleeding into brain tissue) starves neurons of oxygen within minutes. Rapid hospital recognition and emergency brain CT imaging determine whether clot-dissolving therapy or blood pressure stabilization is required.',
    practicalGuidance:
      'Use the FAST check immediately: Face drooping on one side when smiling, Arm drifting downward when both arms are raised, Speech slurred or strangely confused, and Time to call 999 / 112 or rush straight to the nearest equipped emergency hospital. Note the exact minute symptoms started.',
    cautions:
      'NEVER give food, water, or aspirin at home to a suspected stroke patient — aspirin can worsen a hemorrhagic brain bleed, and impaired swallowing causes dangerous choking.'
  },
  {
    id: 'med-heart-failure-arrhythmia',
    topic: 'Heart Failure, Leg Swelling, Palpitations & Arrhythmias',
    category: 'Cardiovascular',
    preferredStyle: 'clinician_differential',
    keywords: ['heart failure', 'swollen ankles', 'orthopnea', 'palpitations', 'arrhythmia', 'afib', 'irregular heartbeat', 'racing heart', 'shortness of breath lying flat'],
    directAnswer: 'Waking breathless lying flat, swelling in both ankles, or chaotic fluttering heartbeats signal possible heart failure or arrhythmia needing prompt ECG and heart review.',
    summary:
      'When the heart muscle weakens or stiffens (often from long-standing high blood pressure, previous heart attack, or rheumatic valve disease), fluid backs up into the lungs and lower legs. Arrhythmias such as atrial fibrillation cause erratic impulses that trigger palpitations, fatigue, and stroke clots if untreated.',
    practicalGuidance:
      'Weigh daily at the same morning hour, limit salt strictly, elevate swollen legs when resting, prop pillows if breathing feels tight flat, and ask a clinician for an ECG, echocardiogram, and blood tests (renal panel, electrolytes, BNP/thyroid).',
    cautions:
      'Sudden crushing chest pressure, pink frothy cough, fainting, resting pulse consistently >120 or <45 bpm, or sudden severe breathlessness requires emergency hospital admission.'
  },
  {
    id: 'med-cholesterol-lipids',
    topic: 'Cholesterol, Lipid Profile & Atherosclerosis Prevention',
    category: 'Cardiovascular',
    preferredStyle: 'lifestyle_coaching',
    keywords: ['cholesterol', 'ldl', 'hdl', 'triglycerides', 'lipid profile', 'plaques', 'arteries', 'statin', 'atorvastatin'],
    directAnswer: 'Lowering excess LDL cholesterol through soluble fiber, healthy fats, exercise, and statins when indicated prevents gradual plaque buildup inside arteries.',
    summary:
      'While cells need cholesterol to build hormones and membranes, excess LDL particles lodge inside artery walls over years, forming stiff plaques that narrow blood flow to the heart and brain. HDL helps shuttle excess lipids back to the liver for clearing.',
    practicalGuidance:
      'Swap deep-fried trans fats and fatty cuts for avocado, groundnuts in moderation, sesame (simsim), silverfish/tilapia, oats, beans, and abundant leafy vegetables, paired with 150 minutes of weekly brisk activity.',
    cautions:
      'If a clinician prescribes atorvastatin or simvastatin because of diabetes, heart risk, or high LDL, take it consistently every evening (if simvastatin) and report unexplained severe muscle soreness.'
  },
  {
    id: 'med-sickle-cell-care',
    topic: 'Sickle Cell Disease: Daily Prevention & Crisis Care',
    category: 'Infectious Diseases',
    preferredStyle: 'clinical_education',
    keywords: ['sickle cell', 'sickle', 'ss', 'as', 'trait', 'vaso occlusive', 'pain crisis', 'hydroxyurea', 'folic acid', 'dactylitis'],
    directAnswer: 'Staying deeply hydrated, avoiding cold shock or infection, taking daily folic acid and malaria prophylaxis, and taking hydroxyurea when prescribed sharply reduce sickle cell crises.',
    summary:
      'In sickle cell disease (HbSS), red blood cells bend into stiff crescent shapes when dehydrated, cold, stressed, or oxygen-deprived, blocking tiny blood vessels and triggering severe bone/chest pain or sudden drops in hemoglobin.',
    practicalGuidance:
      'Drink extra clean water every single day, keep warm in rainy or cold weather, sleep under mosquito nets, attend regular sickle cell clinics for pneumococcal vaccines, daily folic acid, penicillin prophylaxis in young children, and physician-monitored hydroxyurea.',
    cautions:
      'Go to hospital immediately if someone with sickle cell develops fever >=38°C, chest pain with cough/shortness of breath (acute chest syndrome), sudden severe abdominal swelling/pale palms (splenic sequestration), priapism >2–4 hours, or stroke symptoms.'
  },
  {
    id: 'med-hepatitis-b-liver',
    topic: 'Hepatitis B, Hepatitis A & Protecting Liver Health',
    category: 'Gastrointestinal',
    preferredStyle: 'clinical_education',
    keywords: ['hepatitis b', 'hepatitis', 'hbv', 'hbsag', 'liver', 'jaundice', 'tenofovir', 'hepatitis vaccine', 'cirrhosis'],
    directAnswer: 'Hepatitis B vaccination safely prevents lifelong liver infection, while people testing positive need viral load monitoring and liver-sparing habits.',
    summary:
      'Hepatitis B spreads through blood, unsafe needles, unprotected sex, or from mother to newborn during birth — often quietly without early pain while gradually inflaming liver tissue. Hepatitis A spreads through contaminated food or water and usually resolves cleanly with supportive rest.',
    practicalGuidance:
      'Adults who test HBsAg-negative and unvaccinated should complete the 3-dose Hepatitis B vaccine series. Babies born to HBsAg-positive mothers need birth-dose Hep B vaccine (plus HBIG where available) within 24 hours. Avoid alcohol and unprescribed herbal mixtures completely to protect liver cells.',
    cautions:
      'Never share razors or needles, and seek prompt physician assessment if jaundice (yellow eyes), dark urine, easy bruising, or swollen abdomen appears.'
  },
  {
    id: 'med-kidney-stones-ckd',
    topic: 'Kidney Stones (Renal Colic) & Chronic Kidney Disease Care',
    category: 'Endocrinology',
    preferredStyle: 'clinician_differential',
    keywords: ['kidney stone', 'kidney stones', 'renal colic', 'flank pain', 'ckd', 'creatinine', 'egfr', 'gfr', 'proteinuria', 'dialysis'],
    directAnswer: 'Sharp wave-like side-to-groin pain points toward a kidney stone, whereas silent high blood pressure or foamy urine often signals early chronic kidney strain.',
    summary:
      'Kidney stones form when concentrated minerals crystallize in low urine volume, causing intense cramping flank pain that radiates toward the groin alongside pink or bloody urine. Chronic kidney disease develops more quietly over months from hypertension, diabetes, untreated infections, or heavy NSAID painkiller use.',
    practicalGuidance:
      'Hydrate generously with water (add fresh lemon juice occasionally for natural citrate protection), lower excess sodium and sugary colas, and protect kidneys by avoiding chronic ibuprofen/diclofenac without a doctor.',
    cautions:
      'Flank pain accompanied by high fever and shivering chills suggests an obstructed infected kidney — seek emergency hospital drainage and IV antibiotics immediately.'
  },
  {
    id: 'med-thyroid-disorders',
    topic: 'Thyroid Imbalance: Hypothyroidism vs Hyperthyroidism',
    category: 'Endocrinology',
    preferredStyle: 'clinician_differential',
    keywords: ['thyroid', 'tsh', 'hypothyroid', 'hyperthyroid', 'goiter', 'goitre', 'neck swelling', 'graves', 'levothyroxine', 'iodized salt'],
    directAnswer: 'An underactive thyroid slows metabolism (fatigue, weight gain, cold intolerance), while an overactive thyroid speeds everything up (racing heart, tremor, weight loss).',
    summary:
      'Your thyroid gland at the base of the neck releases T4 and T3 hormones that set the body’s metabolic thermostat. Iodine deficiency or autoimmune inflammation can swell the gland (goiter) or swing TSH levels out of range.',
    practicalGuidance:
      'Use properly iodized salt in daily cooking to prevent iodine-deficiency goiter, and ask a clinician for simple TSH and Free T4 blood tests if unexplained prolonged fatigue, heat intolerance, trembling hands, or neck swelling develops.',
    cautions:
      'If prescribed levothyroxine, take it first thing on an empty stomach with plain water 30–60 minutes before breakfast or calcium/iron supplements. High fever with racing pulse >130 and confusion in known hyperthyroidism (thyroid storm) is an emergency.'
  },
  {
    id: 'med-epilepsy-seizures',
    topic: 'Epilepsy Management & Safe Seizure First Aid',
    category: 'Mental Health & Neurology',
    preferredStyle: 'urgent_triage',
    keywords: ['epilepsy', 'seizure', 'seizures', 'fit', 'fits', 'convulsion', 'convulsions', 'phenytoin', 'carbamazepine', 'valproate', 'recovery position'],
    directAnswer: 'During an active seizure, protect the head, turn the person gently onto their side, time it, and NEVER put spoons or fingers in their mouth.',
    summary:
      'Epilepsy involves recurrent unprovoked surges of electrical brain activity. With consistent daily anti-seizure medicine, roughly 70% of people achieve steady seizure control and lead completely normal lives.',
    practicalGuidance:
      'For someone convulsing: ease them onto the floor away from fire or sharp corners, cushion the head with folded cloth, roll them onto their side once safe so saliva drains freely, loosen tight collars, and stay calm until alertness returns.',
    cautions:
      'Seek emergency care if a seizure lasts over 5 minutes, repeats back-to-back without waking, happens in water, causes serious head trauma, or occurs during pregnancy. Never abruptly stop prescribed anti-seizure pills — rebound seizures can occur.'
  },
  {
    id: 'med-dental-oral-health',
    topic: 'Toothache, Cavities, Gum Disease & Oral Abscesses',
    category: 'Dental, Eye & Skin Care',
    preferredStyle: 'clinical_education',
    keywords: ['toothache', 'tooth pain', 'cavity', 'cavities', 'caries', 'dental', 'dentist', 'gingivitis', 'gum bleeding', 'abscess', 'bad breath'],
    directAnswer: 'Brush twice daily with fluoride toothpaste, avoid sleeping with sugary drinks, and seek prompt dental drainage if tooth pain causes facial swelling or fever.',
    summary:
      'Oral bacteria ferment dietary sugars into acid that erodes enamel into painful cavities and inflames gums (gingivitis). Left untreated, infection reaches the nerve pulp and spreads into surrounding jawbone or deep facial spaces.',
    practicalGuidance:
      'Gently floss between teeth, rinse with warm salt water after meals to calm tender gums, limit sticky sweets between meals, and use paracetamol for temporary pain relief while booking a proper dental exam.',
    cautions:
      'Spreading cheek or eye-area swelling, fever, difficulty opening your mouth, or trouble swallowing saliva alongside a toothache indicates a dangerous deep-space abscess needing urgent antibiotics and drainage.'
  },
  {
    id: 'med-eye-ophthalmology',
    topic: 'Eye Care: Conjunctivitis, Cataracts, Glaucoma & Chemical Splash First Aid',
    category: 'Dental, Eye & Skin Care',
    preferredStyle: 'urgent_triage',
    keywords: ['conjunctivitis', 'pink eye', 'cataract', 'glaucoma', 'eye pain', 'red eye', 'eye drop', 'chemical in eye', 'vision loss', 'vitamin a'],
    directAnswer: 'Never put herbs or leftover steroid eye drops in a sore eye; rinse chemical splashes with clean water for 15+ minutes and get emergency eye care for sudden vision loss or severe pain.',
    summary:
      'Eye symptoms range from self-limiting viral conjunctivitis ("red eye") and dry itchy allergies to silent high eye pressure (glaucoma) and cloudy lenses (cataracts). Preserving sight depends on distinguishing harmless irritation from corneal ulcers or acute angle-closure glaucoma.',
    practicalGuidance:
      'Wash hands thoroughly before touching eyelids, avoid sharing towels during pink eye outbreaks, eat Vitamin A-rich greens, carrots, and orange sweet potatoes for night vision, and wear protective eyewear around grinding, welding, or agricultural sprays.',
    cautions:
      'Sudden blurred vision with severe eye ache and halos around lights, sticky thick pus in a newborn’s eyes, deep penetrating eye injury, or chemical splash requires immediate hospital ophthalmology care.'
  },
  {
    id: 'med-burns-wound-tetanus',
    topic: 'Burns, Cuts, Wound Care & Tetanus Prevention',
    category: 'Emergency Medicine',
    preferredStyle: 'urgent_triage',
    keywords: ['burn', 'scald', 'cut', 'wound', 'bleeding', 'tetanus', 'stitches', 'infection', 'pus', 'dressing'],
    directAnswer: 'Cool thermal burns gently under clean running room-temperature water for 20 minutes — never apply toothpaste, butter, oil, or mud — and cover loosely with clean cloth or wrap.',
    summary:
      'Proper immediate wound care reduces scarring and blocks deadly bacterial infections such as Staphylococcus cellulitis and Clostridium tetani (tetanus). Cleanliness, moist sterile healing, and up-to-date tetanus toxoid immunization protect tissue recovery.',
    practicalGuidance:
      'For minor cuts, wash hands first, rinse dirt thoroughly with clean running water or saline, press gently with clean gauze until bleeding stops, apply plain petroleum jelly or prescribed antiseptic dressing, and keep covered cleanly.',
    cautions:
      'Any deep, jagged, soil-contaminated, or rust/nail puncture wound needs a clinic check for tetanus booster status within 48 hours. Large burns, blistered face/hand/genital burns, electrical burns, or spreading warm red streaks around a wound require hospital care.'
  },
  {
    id: 'med-rabies-snakebite-poisoning',
    topic: 'Animal Bites (Rabies PEP), Snakebites & Accidental Poisoning',
    category: 'Emergency Medicine',
    preferredStyle: 'urgent_triage',
    keywords: ['rabies', 'dog bite', 'cat bite', 'snakebite', 'snake bite', 'venom', 'poison', 'poisoning', 'kerosene', 'pesticide', 'bleach', 'antivenom'],
    directAnswer: 'Wash dog/animal bites immediately with soap and running water for 15 minutes and get rabies vaccination right away; immobilize snakebite limbs without cutting or tying tourniquets.',
    summary:
      'Toxins and bites require exact calm first aid because common myths actually cause fatal harm. Rabies becomes almost 100% fatal once symptoms appear, yet prompt washing plus rabies PEP vaccine stops it completely. With snakebites, cutting or tourniquets destroy limb tissue faster than venom.',
    practicalGuidance:
      'For animal bites: flush vigorously with soap and water for 15 full minutes and go directly to a clinic for Rabies PEP + tetanus check. For snakebites: lay the victim calm and still, splint the limb lightly below heart level, remove rings/watches before swelling, and transfer urgently for antivenom.',
    cautions:
      'For swallowed kerosene, bleach, acid, or pesticides: NEVER force vomiting — vomiting burns the throat twice. Bring the container label safely to the emergency room immediately.'
  },
  {
    id: 'med-typhoid-brucellosis-bilharzia',
    topic: 'Typhoid Fever, Brucellosis & Bilharzia (Schistosomiasis)',
    category: 'Infectious Diseases',
    preferredStyle: 'clinician_differential',
    keywords: ['typhoid', 'widal', 'salmonella', 'brucellosis', 'unpasteurized milk', 'bilharzia', 'schistosomiasis', 'praziquantel', 'snail'],
    directAnswer: 'Persistent stepwise fever with abdominal pain and constipation or diarrhea often calls for blood/stool confirmation of typhoid or brucellosis rather than relying on unreliable rapid tests alone.',
    summary:
      'Because typhoid (Salmonella Typhi), brucellosis (from unboiled milk/meat), and malaria all cause fever, aches, and fatigue, misdiagnosis is common. Meanwhile, bilharzia spreads through skin contact with snail-bearing freshwater lakes and causes urinary blood or liver/bowel inflammation.',
    practicalGuidance:
      'Boil all fresh milk thoroughly before drinking, drink only boiled or treated water, cook food piping hot, wash hands thoroughly after sanitation, and avoid wading barefoot in snail-infested shallow freshwater.',
    cautions:
      'Widal tests frequently give false positives in malaria-endemic areas — ask clinicians for blood culture or proper diagnostic evaluation before taking repeat antibiotics. Praziquantel clears schistosomiasis safely under clinic dosing.'
  },
  {
    id: 'med-mens-prostate-testicular',
    topic: 'Men’s Health: Prostate Enlargement (BPH) & Testicular Pain Emergency',
    category: 'Internal Medicine',
    preferredStyle: 'urgent_triage',
    keywords: ['prostate', 'bph', 'weak stream', 'urinary frequency night', 'nocturia', 'testicle', 'testicular pain', 'scrotal swelling', 'mens health'],
    directAnswer: 'Gradual nighttime urination and weak urine flow in older men commonly reflect benign prostate enlargement, while sudden severe one-sided testicular pain is a 6-hour surgical emergency.',
    summary:
      'As men age past 45–50, benign enlargement of the prostate gland (BPH) gently squeezes the urethra, causing hesitancy, weak flow, dribbling, or waking multiple times at night to urinate. By contrast, acute twisting of the spermatic cord (testicular torsion) in boys or young men cuts off blood supply within hours.',
    practicalGuidance:
      'For mild prostate urinary symptoms, cut down fluids 2 hours before bedtime, limit evening alcohol and caffeine, avoid decongestant cold pills that tighten bladder muscles, and see a doctor for prostate exam, urinalysis, and medications like tamsulosin when indicated.',
    cautions:
      'Sudden severe testicular pain with nausea/vomiting demands emergency surgical evaluation within 4–6 hours to save the testicle. Inability to pass urine at all (acute urinary retention) also needs immediate hospital catheter relief.'
  },
  {
    id: 'med-womens-pcos-menopause',
    topic: 'PCOS, Fibroids & Menopause Wellness',
    category: 'Maternal & Reproductive',
    preferredStyle: 'clinical_education',
    keywords: ['pcos', 'polycystic', 'fibroids', 'fibroid', 'menopause', 'hot flashes', 'irregular periods', 'pelvic heaviness', 'hormones'],
    directAnswer: 'Irregular skipped cycles with excess facial hair or acne often indicate PCOS, heavy prolonged bleeding with pelvic pressure points to fibroids, and transition symptoms past age 45–52 reflect menopause.',
    summary:
      'Women’s hormonal health evolves across life stages. Polycystic ovary syndrome (PCOS) links insulin resistance with irregular ovulation; uterine fibroids are non-cancerous muscular growths that can enlarge menstrual bleeding and cause anemia; and menopause reflects natural ovarian transition.',
    practicalGuidance:
      'Balanced whole-food meals low in refined sugars, strength movement, and healthy sleep substantially improve insulin sensitivity in PCOS. Iron-rich meals help buffer heavy cycles while pelvic ultrasound and hemoglobin checks guide safe targeted treatment.',
    cautions:
      'Any vaginal bleeding after 12 full months of menopause, sudden severe one-sided pelvic pain, or heavy flooding bleeding causing dizziness requires prompt gynecologic examination.'
  },
  {
    id: 'med-mental-ptsd-stress-burnout',
    topic: 'Trauma Recovery, Burnout, Postpartum Mood & Autonomic Regulation',
    category: 'Mental Health & Behavior',
    preferredStyle: 'lifestyle_coaching',
    keywords: ['ptsd', 'trauma', 'burnout', 'exhaustion', 'postpartum depression', 'new mom sad', 'nervous breakdown', 'grief', 'coping', 'breathing exercise'],
    directAnswer: 'Persistent emotional numbness, flashbacks, postpartum sadness beyond two weeks, or total burnout are treatable physiological stress states — not personal weakness.',
    summary:
      'Prolonged crisis, trauma, caregiving overload, or postpartum hormonal shifts keep the body’s sympathetic stress system locked in overdrive, raising cortisol and fragmenting sleep, digestion, and concentration.',
    practicalGuidance:
      'Practice slow physiological sighs (two short inhales through the nose followed by one long unhurried exhale through the mouth), protect sleep rhythms, share burdens early with trusted family or a trained counselor, and schedule screen-free outdoor walks.',
    cautions:
      'Any postpartum mother feeling detached from her baby, overwhelmed by intrusive fears, or having thoughts of self-harm or harming anyone needs compassionate urgent human clinical support the same day.'
  },
  {
    id: 'med-gout-osteoarthritis',
    topic: 'Gout Flares, Osteoarthritis & Bone Protection',
    category: 'Musculoskeletal & Dermatology',
    preferredStyle: 'clinician_differential',
    keywords: ['gout', 'uric acid', 'big toe pain', 'osteoarthritis', 'rheumatoid arthritis', 'osteoporosis', 'bone health', 'calcium', 'joint swelling'],
    directAnswer: 'Sudden fiery swelling in the base of the big toe points strongly toward uric acid crystals (gout), whereas morning stiffness loosening slowly suggests wear-and-tear or inflammatory arthritis.',
    summary:
      'Joint pain tells different stories by pattern. Gout strikes abruptly overnight as razor-sharp uric acid crystals inflame a single joint (often the big toe or ankle). Osteoarthritis develops slowly in weight-bearing knees and hips, whereas symmetrical small-joint morning stiffness (>1 hour) suggests rheumatoid arthritis.',
    practicalGuidance:
      'For gout prevention, drink plenty of water daily, limit organ meats, beer/alcohol, and sweet fructose sodas, and work with a doctor on urate-lowering medicines like allopurinol once acute flares settle. Gentle low-impact swimming or cycling keeps osteoarthritic cartilage nourished.',
    cautions:
      'A single hot, intensely swollen joint accompanied by high fever and shivering chills must be evaluated urgently to rule out septic bacterial joint infection.'
  },
  {
    id: 'med-allergies-anaphylaxis',
    topic: 'Allergies, Hives & Life-Threatening Anaphylaxis',
    category: 'Emergency Medicine',
    preferredStyle: 'urgent_triage',
    keywords: ['anaphylaxis', 'allergic reaction', 'epipen', 'adrenaline', 'epinephrine', 'swollen lips', 'swollen tongue', 'peanuts', 'penicillin allergy'],
    directAnswer: 'Swelling of the lips or tongue, noisy wheezing, throat tightness, or fainting dizziness after a food, sting, or drug is anaphylaxis — call emergency services immediately for injectable epinephrine.',
    summary:
      'Mild allergies release histamine in the skin or nose, causing hives or sneezing. True anaphylaxis floods the bloodstream simultaneously, narrowing the airway throat and dropping blood pressure precipitously within minutes.',
    practicalGuidance:
      'Know and carry clear written documentation of serious drug or food allergies, and verify every new prescription ingredient if you have had hives or facial swelling from penicillin, sulfa drugs, or NSAIDs in the past.',
    cautions:
      'Do NOT rely on oral antihistamine tablets alone for throat tightness, hoarse voice, wheezing, or dizziness — lay the person flat with legs raised (or sit upright if breathing is hardest) and get emergency injectable epinephrine immediately.'
  },
  {
    id: 'med-geriatrics-fall-prevention',
    topic: 'Healthy Aging, Fall Prevention & Polypharmacy Safety',
    category: 'Nutrition & Preventive Wellness',
    preferredStyle: 'lifestyle_coaching',
    keywords: ['elderly', 'senior', 'aging', 'older adult', 'fall prevention', 'falls', 'memory loss', 'dementia', 'polypharmacy', 'balance'],
    directAnswer: 'Good lighting, non-slip mats, vision checks, leg strength exercises, and annual medicine reviews dramatically prevent dangerous falls in older adults.',
    summary:
      'A single hip fracture or head injury from an indoor trip can threaten an older adult’s independence, yet most falls trace back to fixable causes: loose floor rugs, poor hallway lighting, blurry glasses, dizziness from overlapping blood pressure or sleeping pills, or dehydration.',
    practicalGuidance:
      'Install bright nightlights between bedroom and bathroom, remove loose cords or slippery mats, keep an updated written list of every prescription and herb to review with a clinician every 6–12 months, and encourage daily sit-to-stand leg strengthening.',
    cautions:
      'Sudden acute confusion, new urinary difficulty, or sudden balance loss over hours in an elderly person is delirium rather than normal aging — screen urgently for UTI, pneumonia, low sodium, or low blood sugar.'
  },
  {
    id: 'med-deworming-parasites',
    topic: 'Intestinal Worms, Hygiene & Routine Childhood Deworming',
    category: 'Pediatrics',
    preferredStyle: 'direct_fact',
    keywords: ['worms', 'deworming', 'albendazole', 'mebendazole', 'hookworm', 'roundworm', 'tapeworm', 'itchy bottom', 'pinworm'],
    directAnswer: 'Routine deworming every 6 months in endemic areas alongside clean shoes, washed produce, and handwashing protects children from hookworm anemia and stunted growth.',
    summary:
      'Soil-transmitted helminths such as hookworm, Ascaris roundworm, and pinworms drain iron and protein from growing children silently. Hookworm larvae enter directly through bare feet walking on contaminated damp soil, while roundworm eggs travel via unwashed hands or raw vegetables.',
    practicalGuidance:
      'Encourage children to wear shoes outdoors, keep fingernails trimmed short, wash raw fruits carefully, and follow clinic deworming schedules (such as single-dose Albendazole 400mg for age >=2 years as recommended by MoH Child Health Days).',
    cautions:
      'Albendazole and mebendazole are generally avoided in the 1st trimester of pregnancy and require weight/age confirmation in toddlers under 2 years.'
  },

  // =========================================================================
  // 3. HUMAN ANATOMY, PHYSIOLOGY & GENERAL SCIENCE (12+ TOPICS)
  // =========================================================================
  {
    id: 'sci-immune-vaccines-memory',
    topic: 'How the Immune System & Vaccines Build Biological Memory',
    category: 'Anatomy & Science',
    preferredStyle: 'nature_narrative',
    keywords: ['immune system', 'antibodies', 'white blood cells', 't cells', 'vaccine works', 'immunity', 'antigens', 'lymph nodes', 'spleen'],
    directAnswer: 'Vaccines safely show your immune system a harmless blueprint of a germ so memory B and T cells neutralize the real pathogen before severe illness starts.',
    summary:
      'Your immune defense works in two coordinated waves. Innate cells (neutrophils, macrophages) respond within minutes with heat and inflammation to slow invaders, while adaptive lymphocytes (B-cells crafting targeted antibodies and T-cells clearing infected cells) build lasting biochemical memory for years.',
    practicalGuidance:
      'A mild sore arm or low 24-hour warmth after a vaccination is simply your innate and adaptive defenses rehearsing cleanly — hydrate well and rest normally.',
    cautions:
      'Repeated unexplained severe infections, chronic swollen lymph nodes lasting over a month, or persistent unexplained fevers should be evaluated medically.'
  },
  {
    id: 'sci-digestive-microbiome',
    topic: 'Digestion & the Gut Microbiome: Why Fiber Feeds Immunity',
    category: 'Anatomy & Science',
    preferredStyle: 'nature_narrative',
    keywords: ['digestion', 'gut microbiome', 'probiotics', 'fiber', 'fibre', 'intestines', 'stomach acid', 'prebiotic', 'fermented'],
    directAnswer: 'Trillions of friendly gut bacteria ferment plant fiber into short-chain fatty acids that nourish intestinal lining cells and calm excessive inflammation.',
    summary:
      'Human digestion spans mechanical chewing, acidic stomach breakdown, bile fat emulsification, and enzymatic small-bowel absorption before reaching the colon — home to trillions of beneficial microbes. Those friendly microbes crowd out harmful bacteria and synthesize vitamin K and anti-inflammatory metabolites.',
    practicalGuidance:
      'Feed your microbiome daily with diverse plant fibers (beans, millet, matooke, greens, onions, bananas) and traditional fermented foods like plain yogurt or fermented porridge (bushera/obushera), while avoiding unnecessary antibiotic courses.',
    cautions:
      'Persistent blood in stool, unexplained weight loss, severe night abdominal pain, or chronic diarrhea lasting >2 weeks requires proper medical investigation.'
  },
  {
    id: 'sci-nervous-system-sleep-focus',
    topic: 'Brain Neurons, Neurotransmitters & Pain Signaling',
    category: 'Anatomy & Science',
    preferredStyle: 'direct_fact',
    keywords: ['brain', 'neurons', 'nervous system', 'synapse', 'dopamine', 'serotonin', 'neuropathy', 'tingling', 'nerves'],
    directAnswer: 'Neurons fire tiny electrical pulses across synapses using chemical messengers like dopamine, serotonin, and GABA to coordinate movement, mood, and sensation.',
    summary:
      'Your central brain and spinal cord branch outward through miles of peripheral nerves carrying touch, heat, and pain signals inward while sending motor instructions outward to muscles. Myelin fatty sheaths wrap nerves like insulation on wire so signals stay swift.',
    practicalGuidance:
      'Protect nerve myelin and circulation through steady Vitamin B12 intake (fish, eggs, meat, fortified foods), controlled blood sugar, alcohol moderation, and quality nightly deep sleep when brain glymphatic fluid washes out metabolic waste.',
    cautions:
      'Gradual numbness or burning pins-and-needles in both feet calls for diabetes and B12 testing; sudden one-sided weakness is a stroke emergency.'
  },
  {
    id: 'sci-antibiotics-vs-viruses',
    topic: 'Antibiotics vs Viruses: Why Completing Courses Stops Resistance',
    category: 'Anatomy & Science',
    preferredStyle: 'direct_fact',
    keywords: ['antibiotic resistance', 'antibiotics virus', 'bacteria vs virus', 'superbug', 'why finish antibiotics', 'viral infection'],
    directAnswer: 'Antibiotics target bacterial cell walls or ribosomes and have zero effect on viruses like flu or common colds — stopping bacterial courses early breeds drug-resistant survivors.',
    summary:
      'Bacteria are complete free-living single cells that replicate independently, whereas viruses are tiny genetic packages that hijack host cells. Taking amoxicillin or ciprofloxacin for a viral sniffle leaves viral replication untouched while wiping out helpful gut bacteria and training surviving microbes to resist drugs.',
    practicalGuidance:
      'Ask your clinician or pharmacist whether an illness appears bacterial or viral before using antibiotics, NEVER share leftover antibiotics with someone else, and always finish the exact prescribed days when a bacterial infection is confirmed.',
    cautions:
      'Severe diarrhea following heavy antibiotic use or hives/breathing trouble after an antibiotic pill warrants immediate medical reassessment.'
  },
  {
    id: 'sci-blood-groups-circulation',
    topic: 'Blood Types (ABO/Rh), Blood Donation & Red Cell Lifecycle',
    category: 'Anatomy & Science',
    preferredStyle: 'direct_fact',
    keywords: ['blood group', 'blood type', 'abo', 'rhesus', 'rh negative', 'donate blood', 'blood donation', 'plasma', 'platelets'],
    directAnswer: 'Red blood cells live about 120 days carrying oxygen on iron-rich hemoglobin; ABO and Rh markers determine safe cross-matched blood transfusions.',
    summary:
      'Blood carries oxygen via red cells, fights germs via white cells, seals leaks via platelets, and transports nutrients and hormones in liquid plasma. Matching donor and recipient ABO (A, B, AB, O) and Rhesus (positive/negative) surface markers prevents dangerous immune clumping during life-saving transfusions.',
    practicalGuidance:
      'Healthy adults meeting weight and hemoglobin standards can donate blood voluntarily through Uganda Blood Transfusion Service (UBTS) — one donation helps emergency maternity mothers, accident victims, and children with severe malaria anemia.',
    cautions:
      'Rh-negative pregnant women carrying or potentially carrying an Rh-positive baby require timely anti-D immunoglobulin care at antenatal clinics to protect future pregnancies.'
  },
  {
    id: 'med-asthma-copd-action',
    topic: 'Asthma Inhaler Technique, Spacers & Trigger Control',
    category: 'Respiratory',
    preferredStyle: 'clinical_education',
    keywords: ['asthma', 'inhaler', 'spacer', 'bronchitis', 'copd', 'shortness of breath', 'wheeze', 'chest tightness', 'triggers'],
    directAnswer: 'Pressurized inhalers work far better through a simple spacer chamber because slow deep breaths carry medicine straight into small airways instead of trapping it on the tongue.',
    summary:
      'Asthma inflames and tightens bronchial airways in response to dust mites, cold air, smoke, pollen, or viral colds. Quick-relief salbutamol widens airway muscles within minutes, while daily inhaled steroid controllers calm underlying swelling over weeks.',
    practicalGuidance:
      'Shake the inhaler, seal lips around a spacer, press once and breathe in slowly over 4–5 seconds, hold breath gently for 10 seconds, wait 1 minute before a second puff, and rinse mouth after steroid inhalers.',
    cautions:
      'Blue lips, inability to finish a full sentence in one breath, silent chest despite distress, or needing rescue puffs every 2–3 hours without relief means severe acute asthma — rush for emergency oxygen and nebulized care.'
  },
  {
    id: 'med-diabetes-hypoglycemia',
    topic: 'Low Blood Sugar (Hypoglycemia) vs High Sugar Emergencies',
    category: 'Endocrinology',
    preferredStyle: 'urgent_triage',
    keywords: ['low blood sugar', 'hypoglycemia', 'hypo', 'shaking sweating', 'dka', 'ketoacidosis', 'insulin reaction', '15 15 rule'],
    directAnswer: 'Trembling, cold sweat, confusion, or dizziness on diabetes medication often signals dangerous low blood sugar (<3.9 mmol/L or <70 mg/dL) — give fast sugar right away if awake.',
    summary:
      'While high blood sugar damages vessels slowly over years (unless escalating into fruity-breath DKA vomiting emergencies), low blood sugar starves the brain within minutes and demands immediate treatment before checking anything else.',
    practicalGuidance:
      'Follow the 15-15 rule if conscious and able to swallow: give 15 grams of fast-acting glucose (3–4 glucose tablets, 3 teaspoons of sugar dissolved in water, or half a glass of sweet soda/juice), wait 15 minutes, recheck glucose, and follow with a real complex snack once safe.',
    cautions:
      'NEVER pour liquids or food into the mouth of an unconscious or drowsy seizing person — turn them onto their side and get emergency IV dextrose or glucagon immediately.'
  },
  {
    id: 'med-uti-prevention-hygiene',
    topic: 'Urinary Tract Infections (UTIs): Symptoms, Prevention & Pregnancy Urgency',
    category: 'Infectious Diseases',
    preferredStyle: 'clinical_education',
    keywords: ['uti', 'burning urine', 'painful urination', 'dysuria', 'bladder infection', 'frequent urination', 'cloudy urine', 'pyelonephritis'],
    directAnswer: 'Burning urination and frequent small urges usually point to a lower bladder UTI, whereas fever, nausea, and back flank pain indicate an urgent kidney infection.',
    summary:
      'Most UTIs start when E. coli bacteria travel up the short urethra into the bladder, multiplying quickly when urine sits concentrated or stagnant. Hydration and targeted short antibiotic therapy guided by urinalysis usually clear uncomplicated bladder infections smoothly.',
    practicalGuidance:
      'Drink 2–2.5L of clean water daily, never hold urine for long hours, wipe front-to-back after toilet use, urinate shortly after intercourse, and avoid harsh scented vaginal douches that disrupt protective natural flora.',
    cautions:
      'ANY urinary infection symptoms during pregnancy, or UTI symptoms accompanied by fever, shivering chills, vomiting, or lower back pain require prompt same-day medical treatment.'
  },
  {
    id: 'med-constipation-hemorrhoids',
    topic: 'Constipation, Hemorrhoids & Healthy Bowel Habits',
    category: 'Gastrointestinal',
    preferredStyle: 'lifestyle_coaching',
    keywords: ['constipation', 'hard stool', 'hemorrhoids', 'piles', 'bleeding toilet', 'fiber diet', 'bloating', 'stool'],
    directAnswer: 'Gradually increasing soluble plant fiber together with extra water and daily walking relieves most constipation and stops straining that swells hemorrhoids.',
    summary:
      'Skipping water or fiber dries stool in the colon, forcing straining that swells delicate anal veins (hemorrhoids) and causes tiny painful tears (fissures) with bright red streaks on tissue paper.',
    practicalGuidance:
      'Build up high-fiber foods (papaya/pawpaw, beans, oats, leafy greens, ripe bananas, chia/simsim) alongside plenty of water, never ignore the natural urge to go, and try warm shallow sitz baths for 10–15 minutes if piles ache.',
    cautions:
      'Seek prompt clinician evaluation for black tarry stools, dark blood mixed inside stool, severe cramping inability to pass gas, unintentional weight loss, or new constipation changing persistent bowel habits past age 45.'
  }
];
