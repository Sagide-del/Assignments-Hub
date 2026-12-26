/** name, what it does, the point it names in the picture, and where its number sits (picture is 600 × 400). */
export type Part = [name: string, job: string, x: number, y: number, badgeX: number, badgeY: number];
export type Check = { ask: string; options: string[]; answer: string; why: string };
export type Concept = {
  slug: string; title: string; subject: "Biology" | "Chemistry" | "Physics" | "Geography" | "Mathematics" | "Agriculture";
  grades: [number, number]; photo?: true; caption?: string;
  mission: string; remember: string; steps: string[]; mistake: string;
  parts: Part[]; checks: Check[]; write: string; model: string;
};
const check = (ask: string, options: string[], answer: string, why: string): Check => ({ ask, options, answer, why });

export const CONCEPTS: Concept[] = [
  { slug: "heart", title: "The heart", subject: "Biology", grades: [7, 12], photo: true, caption: "The body’s right side is on the left of the picture.",
    mission: "Follow a drop of blood through the heart.", remember: "Right side to the lungs. Left side to the body.",
    steps: ["Blood low in oxygen enters the right atrium.", "The right ventricle pumps it to the lungs.", "Blood rich in oxygen returns to the left atrium.", "The left ventricle pumps it to the body."],
    mistake: "Blood without much oxygen is dark red, not blue. Pictures use blue only to tell the two sides apart.",
    parts: [["Vena cava", "Brings blood from the body to the heart", 207, 70, 70, 60], ["Right atrium", "Receives blood that is low in oxygen", 200, 176, 70, 176], ["Right ventricle", "Pumps blood to the lungs", 242, 281, 70, 300], ["Aorta", "Carries blood from the heart to the body", 312, 59, 530, 50], ["Left atrium", "Receives blood from the lungs", 391, 160, 530, 165], ["Left ventricle", "Pumps blood to the whole body", 371, 297, 530, 300]],
    checks: [check("Which chamber has the thickest wall?", ["Right atrium", "Left ventricle", "Right ventricle"], "Left ventricle", "It pushes blood all the way round the body."), check("Where does the right ventricle send blood?", ["To the lungs", "To the brain", "To the legs"], "To the lungs", "The blood collects oxygen there."), check("What do the valves do?", ["Make blood", "Stop blood flowing backwards", "Add oxygen"], "Stop blood flowing backwards", "They open one way only.")],
    write: "Explain why the left ventricle needs a thicker wall than the right ventricle.", model: "The left ventricle pumps blood to the whole body, so it needs a stronger push. The right ventricle only pumps to the lungs, which are close by." },
  { slug: "lungs", title: "The breathing system", subject: "Biology", grades: [6, 12], photo: true, caption: "The body’s right side is on the left of the picture.",
    mission: "Trace the path of air from the windpipe into the lungs.", remember: "Down for in, up for out: watch the diaphragm.",
    steps: ["The diaphragm tightens and moves down.", "The chest gets bigger and air flows in.", "Oxygen passes into the blood in tiny air sacs.", "The diaphragm relaxes, moves up and air flows out."],
    mistake: "The lungs have no muscle to pull in air. The diaphragm and rib muscles do that work.",
    parts: [["Trachea", "Carries air down from the throat", 300, 50, 120, 40], ["Right lung", "Takes in oxygen on the body’s right side", 203, 195, 60, 180], ["Diaphragm", "Moves down to draw air in", 200, 330, 60, 330], ["Bronchi", "Two tubes that carry air into the lungs", 306, 122, 480, 50], ["Left lung", "Has a hollow that makes room for the heart", 430, 156, 545, 156], ["Bronchioles", "Small branches that spread air through a lung", 425, 215, 545, 270]],
    checks: [check("What happens to the diaphragm when you breathe in?", ["It moves down", "It moves up", "It stays still"], "It moves down", "That gives the lungs more room."), check("Which gas passes from the lungs into the blood?", ["Carbon dioxide", "Oxygen", "Hydrogen"], "Oxygen", "Body cells need oxygen to release energy."), check("In which order does air travel in?", ["Bronchi, trachea, bronchioles", "Trachea, bronchi, bronchioles", "Bronchioles, bronchi, trachea"], "Trachea, bronchi, bronchioles", "The tubes get smaller and smaller.")],
    write: "Describe what happens in your chest when you breathe in.", model: "The diaphragm tightens and moves down, and the ribs move up and out. The chest gets bigger, so air flows into the lungs." },
  { slug: "digestive-system", title: "The digestive system", subject: "Biology", grades: [5, 12], caption: "A simple view. Parts are not drawn to scale.",
    mission: "Follow a bite of ugali from the mouth onwards.", remember: "Mouth, tube, bag, long pipe, wide pipe.",
    steps: ["Teeth and saliva begin breaking food down.", "The oesophagus pushes food to the stomach.", "The small intestine passes nutrients into the blood.", "The large intestine takes back water."],
    mistake: "Most nutrients are taken in by the small intestine, not the stomach.",
    parts: [["Mouth", "Chews food and mixes it with saliva", 306, 74, 450, 60], ["Oesophagus", "Squeezes food down to the stomach", 300, 140, 450, 135], ["Liver", "Makes bile, which helps break up fats", 262, 198, 110, 180], ["Stomach", "Churns food with acid", 345, 212, 490, 215], ["Small intestine", "Passes nutrients into the blood", 300, 302, 490, 300], ["Large intestine", "Takes water back from what is left", 236, 290, 110, 290]],
    checks: [check("Where are most nutrients absorbed?", ["Stomach", "Small intestine", "Mouth"], "Small intestine", "It is long and has a very large surface."), check("Where does digestion of starch begin?", ["Mouth", "Liver", "Large intestine"], "Mouth", "Saliva has an enzyme that acts on starch."), check("What does the large intestine take back?", ["Bile", "Water", "Protein"], "Water", "This keeps the body from drying out.")],
    write: "Why is it helpful to chew food well?", model: "Chewing breaks food into small pieces with more surface, so saliva and other juices can work on it faster. It is also easier to swallow." },
  { slug: "plant-cell", title: "Inside a plant cell", subject: "Biology", grades: [7, 12], photo: true, caption: "A model with false colours. Parts are not drawn to scale.",
    mission: "Name each part and say what it does for the cell.", remember: "Wall, chloroplasts and one big vacuole: that is a plant.",
    steps: ["The cell wall gives a firm shape.", "The membrane controls what goes in and out.", "Chloroplasts make sugar using light.", "The nucleus controls the cell’s work."],
    mistake: "Plant cells have a cell membrane as well as a cell wall. The membrane lies just inside the wall.",
    parts: [["Cell wall", "Supports the cell and keeps its shape", 57, 38, 170, 24], ["Nucleus", "Controls what the cell does", 129, 176, 35, 210], ["Cytoplasm", "Jelly where many reactions happen", 212, 268, 120, 372], ["Cell membrane", "Controls what enters and leaves", 550, 215, 575, 130], ["Vacuole", "Stores cell sap and keeps the cell firm", 390, 176, 390, 176], ["Chloroplast", "Makes food using light", 504, 269, 490, 372]],
    checks: [check("Which part is found in plant cells but not animal cells?", ["Nucleus", "Cell wall", "Cytoplasm"], "Cell wall", "Animal cells have only a membrane around them."), check("Why do root cells have no chloroplasts?", ["They get no light", "They are too small", "They have no nucleus"], "They get no light", "Chloroplasts need light to make food."), check("What fills the vacuole?", ["Cell sap", "Air", "Starch only"], "Cell sap", "Sap is water with dissolved sugars and salts.")],
    write: "Give two differences between a plant cell and an animal cell.", model: "A plant cell has a cell wall, and an animal cell does not. A plant cell has one large vacuole, and many plant cells have chloroplasts. An animal cell has neither." },
  { slug: "flower", title: "Parts of a flower", subject: "Biology", grades: [5, 12],
    mission: "Find the male parts and the female parts.", remember: "Stigma is sticky. Anthers hold pollen.",
    steps: ["Anthers make pollen.", "Insects or wind carry pollen to a stigma.", "A pollen tube grows down to the ovary.", "The ovary becomes a fruit with seeds."],
    mistake: "Pollination is not fertilisation. Pollination is pollen landing on the stigma. Fertilisation happens later, inside the ovary.",
    parts: [["Petal", "Attracts insects with colour and scent", 150, 130, 55, 100], ["Stigma", "Catches pollen", 300, 84, 300, 30], ["Style", "Joins the stigma to the ovary", 300, 150, 420, 40], ["Anther", "Makes pollen", 372, 134, 530, 110], ["Ovary", "Holds the ovules, which become seeds", 300, 245, 530, 250], ["Sepal", "Protected the flower when it was a bud", 242, 288, 80, 300]],
    checks: [check("Where must pollen land for pollination?", ["Petal", "Stigma", "Sepal"], "Stigma", "The stigma is sticky, so pollen stays on it."), check("What does the ovary become?", ["Fruit", "Leaf", "Root"], "Fruit", "The ovules inside become the seeds."), check("Why do many flowers have bright petals?", ["To attract insects", "To make pollen", "To hold water"], "To attract insects", "Visiting insects carry pollen between flowers.")],
    write: "A farmer’s beans have few bees around them. Why might there be fewer pods?", model: "Bees carry pollen from flower to flower. With fewer bees, fewer flowers may be pollinated, so fewer ovaries grow into pods." },
  { slug: "photosynthesis", title: "Photosynthesis", subject: "Biology", grades: [6, 12],
    mission: "Say what goes into a leaf and what comes out.", remember: "Light, water and carbon dioxide in. Sugar and oxygen out.",
    steps: ["Roots take in water.", "Leaves take in carbon dioxide.", "Chlorophyll traps light energy.", "The plant makes glucose and gives out oxygen."],
    mistake: "Plants do not get their food from the soil. They take water and minerals from it, and make their own food.",
    parts: [["Sunlight", "Gives the energy", 128, 92, 50, 170], ["Carbon dioxide", "Gas taken in from the air", 176, 218, 60, 250], ["Water", "Taken in by the roots", 268, 352, 110, 340], ["Chlorophyll", "Green colour that traps light", 342, 118, 330, 34], ["Oxygen", "Gas given out", 462, 112, 550, 70], ["Glucose", "Sugar the plant makes as food", 382, 212, 540, 230]],
    checks: [check("Which gas do plants take in for photosynthesis?", ["Oxygen", "Carbon dioxide", "Nitrogen"], "Carbon dioxide", "It enters through tiny holes in the leaf."), check("What is the energy source?", ["Soil", "Light", "Wind"], "Light", "Chlorophyll traps the light energy."), check("What happens if a plant is kept in the dark?", ["It cannot make food", "It makes more sugar", "It grows greener"], "It cannot make food", "Without light there is no photosynthesis.")],
    write: "Write the word equation for photosynthesis.", model: "carbon dioxide + water → glucose + oxygen. Light and chlorophyll are needed." },
  { slug: "food-chain", title: "A food chain", subject: "Biology", grades: [4, 9], caption: "Arrows show where the energy goes.",
    mission: "Start with the Sun and follow the energy.", remember: "The arrow means “is eaten by”.",
    steps: ["Grass makes food using sunlight.", "The grasshopper eats the grass.", "The frog eats the grasshopper.", "The snake eats the frog."],
    mistake: "The arrow points to the animal that eats, not to the food.",
    parts: [["Sun", "Where the energy comes from", 72, 66, 150, 40], ["Producer", "Makes its own food", 88, 262, 50, 352], ["Primary consumer", "Eats plants", 226, 262, 226, 352], ["Secondary consumer", "Eats the plant eater", 372, 262, 372, 352], ["Tertiary consumer", "Eats the secondary consumer", 516, 254, 540, 352], ["Decomposer", "Breaks down dead things", 454, 112, 560, 80]],
    checks: [check("Which living thing is the producer?", ["Frog", "Grass", "Snake"], "Grass", "Green plants make their own food."), check("What might happen first if all the frogs died?", ["More grasshoppers", "More snakes", "Less sunlight"], "More grasshoppers", "Nothing in this chain would be eating them."), check("What do fungi do in nature?", ["Break down dead things", "Make sunlight", "Eat live snakes"], "Break down dead things", "They return nutrients to the soil.")],
    write: "Write a food chain with three living things you can find near your home.", model: "Example: maize → weevil → chicken. Check that it starts with a plant and that each arrow points to the eater." },
  { slug: "states-of-matter", title: "Solids, liquids and gases", subject: "Chemistry", grades: [5, 10], caption: "Each ball stands for one tiny particle.",
    mission: "Explain each state by how its particles are packed and move.", remember: "Solid: shake. Liquid: slide. Gas: fly.",
    steps: ["In a solid, particles shake in fixed places.", "Heating gives them more energy to slide past each other.", "More heating lets them escape as a gas.", "Cooling reverses each change."],
    mistake: "Particles do not get bigger when heated. They move more and usually spread further apart.",
    parts: [["Solid", "Particles packed in a fixed pattern", 105, 228, 105, 352], ["Liquid", "Particles touch but slide past each other", 300, 232, 300, 352], ["Gas", "Particles far apart and moving fast", 495, 200, 495, 352], ["Melting", "Solid changes to liquid", 202, 90, 202, 36], ["Evaporation", "Liquid changes to gas", 398, 90, 398, 36], ["Condensation", "Gas changes to liquid", 398, 292, 398, 384]],
    checks: [check("Which state keeps its own shape?", ["Solid", "Liquid", "Gas"], "Solid", "Its particles stay in fixed places."), check("Water drops form on a cold bottle. What is this?", ["Melting", "Condensation", "Freezing"], "Condensation", "Water vapour in the air cools and becomes liquid."), check("Why can a gas be squashed into a small space?", ["Its particles are far apart", "Its particles are soft", "It has no particles"], "Its particles are far apart", "There is a lot of empty space between them.")],
    write: "Wet clothes dry on a line. Explain this using particles.", model: "Particles at the surface of the water gain enough energy to escape into the air as a gas. This is evaporation. Sun and wind make it faster." },
  { slug: "atom", title: "Inside an atom", subject: "Chemistry", grades: [8, 12], caption: "A model of a carbon atom. Real atoms are mostly empty space.",
    mission: "Name the three small particles and say where each is found.", remember: "Protons positive, neutrons neutral, electrons negative.",
    steps: ["Protons and neutrons sit in the nucleus.", "Electrons move around it in shells.", "The number of protons tells you the element.", "Equal protons and electrons make the atom neutral."],
    mistake: "Neutrons are not negative. They have no charge.",
    parts: [["Nucleus", "The small, heavy centre", 300, 172, 300, 34], ["Proton", "Has a positive charge", 282, 188, 90, 150], ["Neutron", "Has no charge", 318, 214, 90, 270], ["Electron", "Has a negative charge", 460, 200, 545, 130], ["Shell", "Path where electrons are found", 413, 313, 520, 330]],
    checks: [check("Which particle has a positive charge?", ["Proton", "Neutron", "Electron"], "Proton", "P for proton and positive."), check("This atom has 6 protons and no overall charge. How many electrons has it?", ["3", "6", "12"], "6", "Positive and negative charges must balance."), check("Where is nearly all the mass?", ["In the shells", "In the nucleus", "In the electrons"], "In the nucleus", "Protons and neutrons are far heavier than electrons.")],
    write: "An atom has 11 protons and 12 neutrons. Give its atomic number and mass number.", model: "Atomic number = number of protons = 11. Mass number = protons + neutrons = 11 + 12 = 23. It is sodium." },
  { slug: "ph-scale", title: "The pH scale", subject: "Chemistry", grades: [7, 12], caption: "Universal indicator colours. Values are typical, not exact.",
    mission: "Place a substance on the scale and say what its number means.", remember: "Below 7 acid. At 7 neutral. Above 7 alkali.",
    steps: ["Test the liquid with universal indicator.", "Match the colour to the scale.", "Read the number.", "Decide: acidic, neutral or alkaline."],
    mistake: "A low pH means more acidic, not less.",
    parts: [["Strongly acidic", "Like stomach acid, about pH 1 to 2", 78, 220, 78, 335], ["Weakly acidic", "Like milk or black tea, about pH 5 to 6", 232, 220, 210, 335], ["Neutral", "Like pure water, pH 7", 300, 220, 300, 335], ["Weakly alkaline", "Like baking soda in water, about pH 8 to 9", 372, 220, 400, 335], ["Strongly alkaline", "Like drain cleaner, about pH 13 to 14", 524, 220, 524, 335]],
    checks: [check("A liquid has pH 3. What is it?", ["Acidic", "Neutral", "Alkaline"], "Acidic", "Any number below 7 is acidic."), check("What colour does universal indicator show in pure water?", ["Red", "Green", "Purple"], "Green", "Green means neutral, pH 7."), check("Which substance could make acidic soil less acidic?", ["Lemon juice", "Agricultural lime", "Vinegar"], "Agricultural lime", "Lime is a base, so it neutralises some of the acid.")],
    write: "Two liquids have pH 2 and pH 6. Which is more acidic, and how do you know?", model: "The liquid with pH 2 is more acidic, because the lower the number below 7, the more acidic the liquid is." },
  { slug: "circuit", title: "A simple electric circuit", subject: "Physics", grades: [5, 12], photo: true,
    mission: "Trace the path of the current with your finger.", remember: "One gap anywhere and the lamp goes out.",
    steps: ["The battery pushes charge round the circuit.", "Wires give it a path.", "A closed switch completes the path.", "The lamp changes electrical energy to light and heat."],
    mistake: "Current is not used up by the lamp. The same current returns to the battery.",
    parts: [["Battery", "Supplies the energy", 85, 200, 40, 90], ["Switch", "Opens or closes the path", 320, 80, 320, 26], ["Lamp", "Gives out light", 540, 178, 560, 70], ["Connecting wire", "Carries the current", 300, 345, 300, 280]],
    checks: [check("What happens when the switch is opened?", ["The lamp gets brighter", "The lamp goes out", "Nothing changes"], "The lamp goes out", "The path is broken, so current stops."), check("Which material could replace the wire?", ["Copper strip", "Plastic ruler", "Dry stick"], "Copper strip", "Copper is a good conductor."), check("Why are wires covered in plastic?", ["Plastic does not conduct well", "Plastic stores charge", "It makes current faster"], "Plastic does not conduct well", "It is an insulator, so it keeps us safer.")],
    write: "A torch does not light. List three things you would check.", model: "Check that the batteries still work and face the right way, that the lamp is not broken, and that the switch and contacts are clean and closing the path." },
  { slug: "lever", title: "How a lever works", subject: "Physics", grades: [5, 12],
    mission: "Show why a small push can lift a heavy load.", remember: "Longer effort arm, easier lift.",
    steps: ["Put the bar on a pivot.", "Place the load near the pivot.", "Push down far from the pivot.", "A small effort lifts the heavy load."],
    mistake: "A lever does not give free energy. You push with less force, but you push further.",
    parts: [["Load", "The weight to be moved", 118, 184, 118, 84], ["Fulcrum", "The point where the bar turns", 210, 268, 210, 372], ["Effort", "The push you give", 520, 116, 520, 40], ["Load arm", "Distance from the load to the fulcrum", 164, 322, 70, 372], ["Effort arm", "Distance from the effort to the fulcrum", 365, 322, 420, 372]],
    checks: [check("How can you make the load easier to lift?", ["Move the fulcrum closer to the load", "Move the fulcrum closer to the effort", "Use a shorter bar"], "Move the fulcrum closer to the load", "This makes the effort arm longer."), check("Which of these is a lever?", ["Claw hammer pulling a nail", "Rope", "Plate"], "Claw hammer pulling a nail", "The handle turns about the head."), check("A 20 N load is 1 m from the fulcrum. What effort 2 m away balances it?", ["10 N", "20 N", "40 N"], "10 N", "20 × 1 = 10 × 2.")],
    write: "Name a lever you use at home. Say where its load, fulcrum and effort are.", model: "Example: a spoon opening a tin. The fulcrum is the rim of the tin, the load is the lid, and the effort is my hand on the handle." },
  { slug: "solar-system", title: "The solar system", subject: "Physics", grades: [4, 9], caption: "Order is correct. Sizes and distances are not to scale.",
    mission: "Name the eight planets in order from the Sun.", remember: "My Very Eager Mother Just Served Us Nyama.",
    steps: ["The Sun is a star in the centre.", "Four small rocky planets come first.", "Then come four giant planets.", "Every planet travels round the Sun."],
    mistake: "Day and night happen because Earth spins, not because the Sun moves round Earth.",
    parts: [["Mercury", "Closest to the Sun and the smallest planet", 136, 200, 136, 110], ["Venus", "The hottest planet", 178, 200, 178, 300], ["Earth", "Our home", 226, 200, 226, 110], ["Mars", "Called the red planet", 272, 200, 272, 300], ["Jupiter", "The largest planet", 342, 200, 342, 90], ["Saturn", "Has the brightest rings", 432, 200, 432, 316], ["Uranus", "Spins on its side", 506, 200, 506, 110], ["Neptune", "Farthest from the Sun", 562, 200, 562, 300]],
    checks: [check("Which planet is third from the Sun?", ["Venus", "Earth", "Mars"], "Earth", "Mercury, Venus, then Earth."), check("How long does Earth take to go round the Sun?", ["One day", "One month", "One year"], "One year", "It takes about 365 days."), check("What is the Sun?", ["A star", "A planet", "A moon"], "A star", "It gives out its own light and heat.")],
    write: "Explain why we have day and night.", model: "Earth spins once in about 24 hours. The side facing the Sun has day, and the side facing away has night." },
  { slug: "water-cycle", title: "The water cycle", subject: "Geography", grades: [4, 10],
    mission: "Follow a drop of water from the lake and back again.", remember: "Up, cool, fall, flow.",
    steps: ["The Sun heats water and it rises as vapour.", "Vapour cools and forms clouds.", "Water falls as rain.", "It flows back or soaks into the ground."],
    mistake: "Clouds are not water vapour. They are tiny drops of water or ice.",
    parts: [["Evaporation", "Water from the lake becomes vapour", 455, 252, 555, 230], ["Condensation", "Vapour cools into cloud drops", 330, 82, 440, 40], ["Precipitation", "Water falls as rain or hail", 216, 164, 330, 170], ["Surface runoff", "Water flows over land to the lake", 292, 272, 372, 226], ["Infiltration", "Water soaks into the ground", 150, 342, 50, 372], ["Transpiration", "Plants give out water vapour", 78, 214, 40, 130]],
    checks: [check("What gives the energy for evaporation?", ["The Moon", "The Sun", "The wind only"], "The Sun", "The Sun’s heat turns liquid water to vapour."), check("What happens to water vapour as it cools?", ["It condenses", "It burns", "It disappears"], "It condenses", "It changes back into tiny drops of water."), check("What could increase surface runoff?", ["Cutting down trees", "Planting trees", "Building terraces"], "Cutting down trees", "Roots and leaves slow water and help it soak in.")],
    write: "How can cutting down a forest change the water cycle nearby?", model: "There is less transpiration, so less vapour enters the air. Rain runs off faster and less soaks in, so there may be more floods and soil erosion." },
  { slug: "volcano", title: "Inside a volcano", subject: "Geography", grades: [7, 12],
    mission: "Trace the path of magma to the surface.", remember: "Magma below. Lava above.",
    steps: ["Hot melted rock collects in a chamber.", "Gas and pressure push it up the vent.", "It erupts from the crater.", "Lava and ash cool and build the cone."],
    mistake: "Magma and lava are not two kinds of rock. Melted rock is called magma underground and lava once it reaches the surface.",
    parts: [["Magma chamber", "Store of melted rock underground", 300, 352, 130, 360], ["Main vent", "Pipe that carries magma up", 300, 250, 130, 262], ["Crater", "Bowl-shaped opening at the top", 300, 136, 150, 130], ["Ash cloud", "Fine rock pieces and gas blown out", 330, 52, 480, 40], ["Lava flow", "Melted rock running down the side", 368, 208, 500, 170], ["Side vent", "Smaller opening on the slope", 425, 262, 545, 262]],
    checks: [check("What is melted rock called once it flows on the surface?", ["Magma", "Lava", "Ash"], "Lava", "It is called magma only while underground."), check("Which mountain is an extinct volcano?", ["Mount Kenya", "Mount Everest", "Table Mountain"], "Mount Kenya", "It was built by eruptions long ago."), check("How can old volcanoes help farmers?", ["They leave fertile soil", "They stop rain", "They cool the soil"], "They leave fertile soil", "Weathered ash and lava are often rich in minerals.")],
    write: "Give one harm and one benefit of volcanoes to people.", model: "Harm: lava and ash can destroy homes and crops and make air unsafe to breathe. Benefit: volcanic areas can give fertile soil, or steam for power, as at Olkaria." },
  { slug: "weeds", title: "Weeds and crops", subject: "Agriculture", grades: [4, 10], photo: true,
    mission: "Look below the ground. What are these plants competing for?", remember: "Weeds steal light, water, food and space.",
    steps: ["Weeds and crops grow in the same soil.", "Their roots take the same water and nutrients.", "Tall weeds can block light.", "The crop grows poorly and yields less."],
    mistake: "Cutting only the top is often not enough. Many weeds grow back from their roots.",
    parts: [["Weeds", "Plants growing where they are not wanted", 130, 137, 40, 60], ["Crop", "The plant the farmer wants", 442, 125, 300, 50], ["Weed roots", "Take water and nutrients from the crop", 78, 290, 40, 380], ["Crop roots", "Take in water and hold the crop up", 440, 312, 560, 380], ["Soil", "Holds water, air and nutrients", 285, 325, 285, 380]],
    checks: [check("What do weeds and crops compete for?", ["Water, light and nutrients", "Only shade", "Only insects"], "Water, light and nutrients", "Both need the same things to grow."), check("When is it best to weed?", ["While weeds are still small", "After weeds make seeds", "After harvest only"], "While weeds are still small", "They have taken less from the soil and have not spread seeds."), check("Which method controls weeds without chemicals?", ["Mulching", "Spraying herbicide", "Adding salt"], "Mulching", "Mulch blocks light, so fewer weeds grow.")],
    write: "Give two ways a farmer can control weeds, and one good point about each.", model: "Hand weeding or digging removes roots and needs only simple tools. Mulching blocks light to weeds and also keeps water in the soil." },
  { slug: "fractions", title: "What a fraction means", subject: "Mathematics", grades: [4, 7],
    mission: "Say what each number in 5/8 tells you.", remember: "Denominator is down. It counts all the equal parts.",
    steps: ["Cut one whole into equal parts.", "Count all the parts: 8.", "Count the coloured parts: 5.", "Write 5 over 8."],
    mistake: "The parts must be equal. A chapati torn into 8 uneven pieces does not show eighths.",
    parts: [["Shaded parts", "The parts we are counting", 226, 145, 330, 60], ["Unshaded parts", "The parts left over", 122, 160, 40, 70], ["Numerator", "Tells how many parts are counted", 470, 128, 560, 90], ["Denominator", "Tells how many equal parts make the whole", 470, 268, 560, 310]],
    checks: [check("What fraction is not shaded?", ["3/8", "5/8", "3/5"], "3/8", "8 − 5 = 3 parts out of 8."), check("Which fraction is equal to 1/2?", ["4/8", "2/8", "5/8"], "4/8", "4 is half of 8."), check("Which is greater?", ["1/3", "1/8", "They are equal"], "1/3", "Fewer equal parts means each part is bigger.")],
    write: "Draw a chapati cut into 6 equal parts. Shade 4 and write the fraction in its simplest form.", model: "4/6 is shaded. Divide the top and bottom by 2 to get 2/3." },
  { slug: "circle", title: "Parts of a circle", subject: "Mathematics", grades: [5, 10],
    mission: "Name each line and say how it is linked to the centre.", remember: "Diameter is double the radius.",
    steps: ["Mark the centre.", "A radius joins the centre to the edge.", "A diameter goes right across through the centre.", "The distance all round is the circumference."],
    mistake: "A chord joins two points on the circle. Only a chord through the centre is a diameter.",
    parts: [["Centre", "The point the same distance from every edge", 300, 200, 262, 252], ["Radius", "Line from the centre to the circle", 354, 146, 480, 60], ["Diameter", "Line across the circle through the centre", 220, 200, 80, 200], ["Chord", "Line joining two points on the circle", 300, 88, 180, 34], ["Sector", "Slice between two radii", 372, 262, 520, 262], ["Circumference", "The distance all the way round", 194, 306, 90, 350]],
    checks: [check("A circle has radius 7 cm. What is its diameter?", ["3.5 cm", "14 cm", "49 cm"], "14 cm", "2 × 7 = 14."), check("Which formula gives the circumference?", ["2πr", "πr²", "r²"], "2πr", "πr² gives the area."), check("Using π = 22/7, find the circumference when the diameter is 14 cm.", ["44 cm", "22 cm", "154 cm"], "44 cm", "22/7 × 14 = 44.")],
    write: "A bicycle wheel has diameter 70 cm. How far does it roll in one turn? Use π = 22/7.", model: "One turn is one circumference: 22/7 × 70 = 220 cm, or 2.2 m." },
  { slug: "pythagoras", title: "Pythagoras’ rule", subject: "Mathematics", grades: [7, 10], caption: "Each small square is one square unit.",
    mission: "Count the small squares. What do you notice?", remember: "Square, square, add, then square root.",
    steps: ["Find the right angle.", "The longest side is opposite it.", "Square the two shorter sides: 9 and 16.", "Add them: 25. The square root is 5."],
    mistake: "The rule works only in a triangle with a right angle.",
    parts: [["Right angle", "The corner that measures 90°", 262, 248, 180, 180], ["Hypotenuse", "The longest side, opposite the right angle", 317, 208, 270, 60], ["Side of 3 units", "Its square has area 9", 254, 208, 90, 230], ["Side of 4 units", "Its square has area 16", 310, 256, 460, 330], ["Square on the longest side", "Its area is 9 + 16 = 25", 400, 130, 540, 110]],
    checks: [check("The shorter sides are 6 cm and 8 cm. Find the longest side.", ["10 cm", "14 cm", "48 cm"], "10 cm", "36 + 64 = 100, and √100 = 10."), check("Which side is the hypotenuse?", ["The one opposite the right angle", "The shortest one", "The bottom one"], "The one opposite the right angle", "It is always the longest side."), check("Which sides make a right-angled triangle?", ["5, 12, 13", "4, 5, 6", "2, 3, 4"], "5, 12, 13", "25 + 144 = 169 = 13².")],
    write: "A ladder 5 m long leans on a wall with its foot 3 m from the wall. How high does it reach?", model: "Height² = 5² − 3² = 25 − 9 = 16, so the height is 4 m." },
];

const SCIENCE = ["Biology", "Chemistry", "Physics"];
/** The learning area this belongs to in the learner's own grade. */
export function areaFor(concept: Concept, grade: number | null) {
  if (grade === null || grade > 9) return concept.subject;
  if (SCIENCE.includes(concept.subject)) return grade > 6 ? "Integrated Science" : "Science";
  return concept.subject === "Geography" ? "Social Studies" : concept.subject;
}
/** Grades 4 to 9 see everything for their grade. Senior learners see the subjects they take. */
export function conceptsFor(grade: number | null | undefined, subjects?: string[]) {
  if (!grade) return [];
  const taken = subjects?.join(" ").toLowerCase();
  return CONCEPTS.filter((row) => grade >= row.grades[0] && grade <= row.grades[1] && (grade < 10 || !taken || taken.includes(row.subject === "Mathematics" ? "math" : row.subject.toLowerCase())));
}
export const names = (concept: Concept) => concept.parts.map((part) => part[0]);
export const wordBank = (concept: Concept) => names(concept).sort((a, b) => a.localeCompare(b));
/** Up to six jobs, in an order that does not follow the numbers. */
export const jobs = (concept: Concept) => concept.parts.slice(0, 6).map(([name, job]) => ({ name, job })).sort((a, b) => a.job.localeCompare(b.job));
export type ConceptAnswers = Record<string, string>;
export const answerKey = (concept: Concept): ConceptAnswers => Object.fromEntries([
  ...concept.parts.map(([name], i) => [`label-${i}`, name]), ...jobs(concept).map(({ name }, i) => [`job-${i}`, name]), ...concept.checks.map(({ answer }, i) => [`check-${i}`, answer]),
]);
export function markConcept(concept: Concept, answers: ConceptAnswers) {
  const key = Object.entries(answerKey(concept));
  return { score: key.filter(([id, value]) => answers[id] === value).length, total: key.length };
}
