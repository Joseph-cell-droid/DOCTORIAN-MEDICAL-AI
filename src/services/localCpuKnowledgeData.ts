/**
 * Broad Core Health & Clinical Knowledge Dataset
 * Supplements the Uganda Clinical Guidelines, WHO Essential Medicines,
 * Lab Interpreters, Drug Interactions, and Regional Hospitals so the
 * from-scratch Local CPU AI can answer wide-ranging health, anatomy,
 * nutrition, preventive care, reproductive, pediatric, and daily wellness questions.
 */

export interface CoreHealthKnowledgeEntry {
  id: string;
  topic: string;
  category: string;
  keywords: string[];
  summary: string;
  practicalGuidance: string;
  cautions: string;
  followUpQuestion: string;
}

export const CORE_HEALTH_KNOWLEDGE_DATASET: CoreHealthKnowledgeEntry[] = [
  {
    id: 'core-sleep-circadian',
    topic: 'Sleep Architecture, Insomnia & Restorative Recovery',
    category: 'Preventive & Wellness',
    keywords: ['sleep', 'insomnia', 'tired', 'fatigue', 'circadian', 'rest', 'awake', 'night', 'nap', 'melatonin'],
    summary:
      'Adults typically need 7 to 9 hours of restorative sleep per night for immune repair, memory consolidation, hormone balance, and cardiovascular recovery. Chronic poor sleep raises blood pressure, blood sugar, and daytime fatigue.',
    practicalGuidance:
      'Keep a consistent wake and bedtime schedule even on weekends, dim bright phone screens 45 minutes before bed, keep your bedroom dark and cool, and avoid heavy meals or caffeine after mid-afternoon.',
    cautions:
      'If sleeplessness lasts more than three weeks or comes with loud gasping/snoring, daytime nodding off, persistent low mood, or palpitations, get checked for sleep apnea, anemia, thyroid imbalance, or anxiety.',
    followUpQuestion: 'How many hours of sleep are you usually getting, and do you wake up frequently at night?'
  },
  {
    id: 'core-hydration-electrolytes',
    topic: 'Hydration, Water Intake & Electrolyte Balance',
    category: 'Nutrition & Physiology',
    keywords: ['water', 'hydration', 'dehydrated', 'thirsty', 'thirst', 'electrolyte', 'urine', 'dark urine', 'liters', 'drink'],
    summary:
      'Clean water supports kidney filtration, temperature control, circulation, and digestion. Most adults need roughly 2 to 2.5 liters (8 to 10 glasses) of clean boiled or treated water daily, increasing during hot weather, fever, physical labor, or breastfeeding.',
    practicalGuidance:
      'Use pale straw-colored urine as a practical hydration check. During diarrhea, heavy sweating, or vomiting, plain water alone is not enough — sip Oral Rehydration Salts (ORS) in small frequent amounts to replace sodium and potassium.',
    cautions:
      'People with heart failure or advanced kidney disease may need tailored fluid limits from their doctor. Seek urgent care if someone cannot keep fluids down, feels dizzy standing up, or stops passing urine for over 6 to 8 hours.',
    followUpQuestion: 'Are you asking for daily wellness hydration, or are you trying to recover from fever, vomiting, or diarrhea?'
  },
  {
    id: 'core-nutrition-balanced-diet',
    topic: 'Balanced Nutrition, Vitamins & Immune Support',
    category: 'Nutrition & Physiology',
    keywords: ['diet', 'nutrition', 'food', 'eat', 'healthy eating', 'vitamin', 'vitamins', 'protein', 'iron', 'immunity', 'weight', 'vegetable', 'fruit', 'matooke', 'millet', 'beans'],
    summary:
      'A balanced East African plate combines energy foods (millet, sorghum, matooke, sweet potatoes, whole maize), body-building proteins and iron (beans, groundnuts, silverfish/mukene, eggs, fish, lean meat), and protective dark greens and fruits (doodo, nakati, sukuma wiki, mangoes, oranges, pawpaw).',
    practicalGuidance:
      'Pair iron-rich greens or beans with vitamin C sources like oranges or tomatoes to boost iron absorption, cut down on added table salt and sugary sodas, and aim for a variety of natural whole foods rather than ultra-processed snacks.',
    cautions:
      'Unintended weight loss, persistent appetite loss, swollen feet, or childhood growth faltering require prompt nutritional and medical evaluation to rule out anemia, malnutrition, diabetes, or chronic infection.',
    followUpQuestion: 'Are you focusing on general family nutrition, pregnancy/child feeding, or managing blood pressure or blood sugar?'
  },
  {
    id: 'core-fitness-cardio',
    topic: 'Physical Activity, Exercise & Heart Conditioning',
    category: 'Preventive & Wellness',
    keywords: ['exercise', 'fitness', 'workout', 'walk', 'walking', 'running', 'heart health', 'weight loss', 'obesity', 'bmi', 'stretch'],
    summary:
      'Regular moderate aerobic movement — such as 30 minutes of brisk walking at least 5 days a week — strengthens the heart muscle, lowers resting blood pressure, improves insulin sensitivity, and boosts mental resilience.',
    practicalGuidance:
      'Start gradually if you have been inactive: begin with 10 to 15 minutes of walking after meals, stay hydrated, wear supportive shoes, and include gentle joint mobility and muscle-strengthening movement twice weekly.',
    cautions:
      'Stop immediately and seek clinical assessment if exercise triggers chest tightness, unusual shortness of breath, dizziness, fainting, or irregular racing heartbeats.',
    followUpQuestion: 'Do you have a specific fitness goal, or are you looking for safe exercise around a medical condition?'
  },
  {
    id: 'core-anemia-blood',
    topic: 'Anemia, Low Hemoglobin, Fatigue & Iron Care',
    category: 'Hematology',
    keywords: ['anemia', 'anaemia', 'low blood', 'pale', 'weakness', 'dizzy', 'dizziness', 'fatigue', 'tiredness', 'iron', 'folic acid', 'hemoglobin'],
    summary:
      'Anemia happens when red blood cells or hemoglobin drop too low to carry adequate oxygen to tissues, commonly caused by iron deficiency, malaria, hookworm infection, heavy menstrual bleeding, pregnancy demands, or sickle cell disease.',
    practicalGuidance:
      'Eat iron- and folate-rich foods like silverfish, liver, beans, lentils, and dark green amaranth, and ask a clinician for a hemoglobin (Hb) test before starting iron tablets so the true cause is treated properly.',
    cautions:
      'Severe paleness of the palms or inner eyelids, shortness of breath at rest, racing heartbeat, fainting, or Hb below 7 g/dL requires urgent hospital evaluation.',
    followUpQuestion: 'Have you noticed pale palms, shortness of breath on mild effort, or had a recent hemoglobin check?'
  },
  {
    id: 'core-kidney-liver',
    topic: 'Kidney & Liver Function Protection',
    category: 'Internal Medicine',
    keywords: ['kidney', 'kidneys', 'renal', 'liver', 'hepatic', 'jaundice', 'yellow eyes', 'swollen legs', 'foamy urine', 'hepatitis'],
    summary:
      'Your kidneys filter waste and balance fluids and salts, while your liver detoxifies medicines, produces clotting proteins, and stores energy. Both organs can suffer silent injury from uncontrolled hypertension, diabetes, infections like viral hepatitis, herbal toxins, or overuse of NSAID painkillers.',
    practicalGuidance:
      'Protect both organs by staying well hydrated with clean water, avoiding unnecessary ibuprofen or diclofenac, limiting alcohol, verifying Hepatitis B vaccination, and keeping blood pressure and blood sugar controlled.',
    cautions:
      'Yellowing of the eyes (jaundice), dark tea-colored urine, sudden swelling around the eyes or ankles, very low urine output, or upper-right abdominal pain need prompt hospital testing.',
    followUpQuestion: 'Have you noticed swelling, yellow eyes, changes in urine, or are you checking medication safety for liver or kidney health?'
  },
  {
    id: 'core-eye-ear-dental',
    topic: 'Eye, Ear & Oral/Dental Health Care',
    category: 'ENT & Primary Care',
    keywords: ['eye', 'eyes', 'red eye', 'vision', 'blurry', 'ear', 'earache', 'hearing', 'tooth', 'toothache', 'gum', 'gums', 'mouth', 'oral'],
    summary:
      'Common eye, ear, and dental complaints include allergic or viral conjunctivitis (itchy or watery red eyes), ear canal or middle ear infections (pain or muffled hearing), and dental caries or gum inflammation.',
    practicalGuidance:
      'Never put breastmilk, herbal drops, or leftover steroid drops into a red eye. Wash hands before touching your face, clean a mildly discharging eye gently with clean cooled boiled water, brush twice daily with fluoride toothpaste, and never insert cotton swabs deep into the ear canal.',
    cautions:
      'Sudden vision loss, severe deep eye pain, chemical splash in the eye (rinse immediately with clean water for 15 minutes), severe facial swelling from a tooth infection, or ear discharge with high fever need urgent clinical attention.',
    followUpQuestion: 'Is the discomfort affecting your eyes, ears, or teeth, and is there swelling, fever, or changes in vision?'
  },
  {
    id: 'core-vaccination-prevention',
    topic: 'Immunizations, Malaria Prevention & Infection Hygiene',
    category: 'Public Health',
    keywords: ['vaccine', 'vaccines', 'immunization', 'immunisation', 'prevention', 'prevent', 'mosquito net', 'handwashing', 'hygiene', 'tetanus', 'bcg', 'polio', 'measles', 'hepatitis'],
    summary:
      'Preventive care saves far more lives than late treatment. In Uganda and East Africa, routine UNEPI childhood vaccines (BCG, Polio, Pentavalent, Pneumococcal, Rotavirus, Measles-Rubella, HPV for girls, plus Tetanus-Diphtheria and Hepatitis B for adults) alongside insecticide-treated mosquito nets and clean water dramatically prevent severe illness.',
    practicalGuidance:
      'Sleep under an insecticide-treated bed net every night, clear stagnant water near homes, boil or treat drinking water, wash hands with soap before eating and after toilet use, and keep every child’s immunization card up to date.',
    cautions:
      'If someone gets a deep dirty wound or animal bite, seek prompt wound cleaning, tetanus protection, and rabies post-exposure vaccination without delay.',
    followUpQuestion: 'Are you checking adult vaccinations, childhood immunization timing, or household prevention steps?'
  },
  {
    id: 'core-womens-reproductive',
    topic: 'Women’s Health, Menstrual Wellness & Family Planning',
    category: 'Reproductive Health',
    keywords: ['menstrual period', 'missed period', 'period pain', 'heavy periods', 'irregular periods', 'menstrual', 'menstruation', 'cramps', 'dysmenorrhea', 'vaginal discharge', 'pelvic', 'breast', 'family planning', 'contraception'],
    summary:
      'Healthy menstrual cycles typically occur every 21 to 35 days lasting 2 to 7 days. Mild cramping is common from uterine prostaglandins, while unusual foul-smelling discharge, itching, pelvic pain, or missed/heavy periods warrant evaluation.',
    practicalGuidance:
      'Warm lower-belly compresses, gentle movement, hydration, and paracetamol or food-accompanied ibuprofen (if no ulcer/bleeding risk) can ease normal menstrual cramps. Regular cervical screening and monthly breast self-awareness support early detection.',
    cautions:
      'Soaking through pads every hour for more than two hours, severe one-sided pelvic pain with missed period, bleeding during pregnancy, or fever with foul vaginal discharge requires immediate medical assessment.',
    followUpQuestion: 'Could pregnancy be a possibility, or are you asking about period pain, irregular bleeding, or contraception?'
  },
  {
    id: 'core-child-fever-pediatrics',
    topic: 'Child Health, Pediatric Fever & Infant Danger Signs',
    category: 'Pediatrics',
    keywords: ['child', 'baby', 'infant', 'toddler', 'pediatric', 'paediatric', 'kid', 'kids', 'breastfeeding', 'teething', 'convulsion'],
    summary:
      'Children can deteriorate much faster than adults during fever, dehydration, malaria, or chest infections. Under WHO IMCI principles, feeding ability, breathing speed, alertness, and hydration matter even more than the exact thermometer number alone.',
    practicalGuidance:
      'Dress a feverish child lightly (never bundle in heavy blankets), continue frequent breastfeeding or clean fluids/ORS, use weight-appropriate pediatric paracetamol guided by a clinician or pharmacist, and test promptly for malaria if living in an endemic area.',
    cautions:
      'Take a child to a clinic immediately if they are under 3 months old with any fever, cannot drink or breastfeed, vomit everything, breathe fast or pull in the lower chest wall, look unusually sleepy, or have a seizure.',
    followUpQuestion: 'How old is the child, roughly how much do they weigh, and are they still drinking and staying alert?'
  },
  {
    id: 'core-anatomy-physiology',
    topic: 'How the Body Works: Heart, Lungs, Immune & Nervous Systems',
    category: 'Medical Education',
    keywords: ['how the body works', 'human body', 'heart', 'lungs', 'immune system', 'nervous system', 'blood circulation', 'antibiotic resistance', 'virus', 'bacteria', 'fever work'],
    summary:
      'The human body maintains balance through connected organ systems: the heart pumps oxygenated blood from the lungs throughout the body under arterial pressure, insulin helps cells absorb blood glucose for energy, fever is a controlled immune rise in body temperature to slow pathogens, and antibiotics kill bacteria — never viruses.',
    practicalGuidance:
      'Understanding why symptoms happen makes care safer: for example, antibiotics do not cure common viral colds and misusing them breeds resistant bacteria, whereas completing prescribed antibiotic or antimalarial courses clears infection cleanly.',
    cautions:
      'Always verify unfamiliar symptoms or internet remedies against established medical guidance and qualified clinical examination.',
    followUpQuestion: 'Would you like a clearer breakdown of a specific organ, symptom, or medication?'
  }
];
