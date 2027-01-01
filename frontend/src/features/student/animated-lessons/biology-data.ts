import cell from "./biology-cell-lesson.json";
import cellParts from "./biology-cell-parts.json";
import chemicals from "./biology-chemicals-lesson.json";
import chemicalsParts from "./biology-chemicals-parts.json";
import intro from "./biology-intro-lesson.json";
import introParts from "./biology-intro-parts.json";
import specimens from "./biology-specimens-lesson.json";
import specimensParts from "./biology-specimens-parts.json";
import { startOf, type Lesson } from "./lesson-data";

type Topic = "intro" | "specimens" | "cell" | "chemicals";
/** Grade 10 Biology, strand 1.0, Cell Biology and Biodiversity. */
export const BIOLOGY: Record<Topic, Lesson> = {
  intro: {
    ...intro, title: "What is Biology? Fields and careers", subject: "Biology", about: "Biology, Grade 10. Covers the fields of Biology and careers, in sub-strand 1.1, Introduction to Biology.",
    find: {
      stopAt: startOf(intro.scenes, "check") - 0.05, ask: "Tap the picture that belongs to Microbiology.", picture: "Four pictures of things that biologists study. Choose one.", answer: "tiny-rods", shapes: introParts,
      notes: { "green-block": "Card A shows a plant cell. Botany is the study of plants.", "six-legs": "Card B shows a beetle. Zoology is the study of animals, and entomology is the study of insects.", "tiny-rods": "Correct. These are bacteria. Microbiology is the study of tiny living things.", "twisted-ladder": "Card D shows DNA. Genetics is about how features are passed on." },
    },
    quick: [
      { ask: "What is Biology?", options: ["The study of living things", "The study of rocks", "The study of the stars"], answer: "The study of living things", why: "It asks how living things are built, how they work and how they live together." },
      { ask: "Which field studies living things and their surroundings?", options: ["Anatomy", "Ecology", "Genetics"], answer: "Ecology", why: "Ecology can lead to work in conservation." },
      { ask: "What is the difference between anatomy and physiology?", options: ["Anatomy is structure, physiology is how the body works", "Anatomy is plants, physiology is animals", "There is no difference"], answer: "Anatomy is structure, physiology is how the body works", why: "Doctors and nurses need both." },
      { ask: "What should guide your choice of career?", options: ["Your gender", "Your interest and ability", "What people say girls or boys should do"], answer: "Your interest and ability", why: "Gender, culture, disability and stereotypes should not decide for you." },
    ],
    worksheet: "Name four fields, match fields to careers and answer a careers question.",
  },
  specimens: {
    ...specimens, title: "Collecting and preserving specimens", subject: "Biology", about: "Biology, Grade 10. Covers collecting, preserving and labelling specimens, in sub-strand 1.2, Specimen Collection and Preservation.",
    find: {
      stopAt: startOf(specimens.scenes, "check") - 0.05, ask: "Tap the best tool for insects that fly.", picture: "Four pictures of things that we use for specimens. Choose one.", answer: "hoop-and-bag", shapes: specimensParts,
      notes: { "hoop-and-bag": "Correct. A sweep net catches insects that fly or rest on grass.", "jar-two-tubes": "Card B is a pooter. It sucks up very small insects.", "buried-cup": "Card C is a pitfall trap. It catches animals that crawl.", "two-thin-arms": "Card D shows forceps. They pick up animals that may sting." },
    },
    quick: [
      { ask: "Why does a pitfall trap have a cover raised on stones?", options: ["To keep out rain", "To make it look nice", "To keep beetles out"], answer: "To keep out rain", why: "Animals can still walk under the cover and fall in." },
      { ask: "What is a collection of pressed plants called?", options: ["A pooter", "A herbarium", "An aquarium"], answer: "A herbarium", why: "The dry plants are mounted on stiff sheets with labels." },
      { ask: "How do we keep a soft animal?", options: ["In ethanol", "Between newspapers", "In the sun"], answer: "In ethanol", why: "Ethanol stops it from rotting. Keep ethanol away from flames." },
      { ask: "Which four facts go on a label?", options: ["Name, place, date and collector", "Name, price, colour and size", "Date, weather, school and teacher"], answer: "Name, place, date and collector", why: "Without them, nobody knows where or when the specimen lived." },
    ],
    worksheet: "Label a pitfall trap, match tools to animals and read a table of results.",
  },
  cell: {
    ...cell, title: "Cell structure and specialised cells", subject: "Biology", about: "Biology, Grade 10. Covers microscopes, organelles, cell size and specialised cells, in sub-strand 1.3, Cell Structure and Specialisation.",
    find: {
      stopAt: startOf(cell.scenes, "check") - 0.05, ask: "Tap the organelle that releases energy.", picture: "Four parts of an animal cell, close up. Choose one.", answer: "folds-in-capsule", shapes: cellParts,
      notes: { "purple-ball": "Card A is the nucleus. It controls the cell.", "folds-in-capsule": "Correct. This is a mitochondrion. It releases energy in aerobic respiration.", "sheets-with-dots": "Card C is the endoplasmic reticulum, with ribosomes on it. It moves proteins.", "yellow-curves": "Card D is the Golgi body. It packs proteins." },
    },
    quick: [
      { ask: "Which microscope can show living cells?", options: ["The light microscope", "The electron microscope", "Both of them"], answer: "The light microscope", why: "A specimen in an electron microscope is dead." },
      { ask: "What is resolution?", options: ["How much bigger the image looks", "How well you can see two close points as separate", "How bright the image is"], answer: "How well you can see two close points as separate", why: "How much bigger the image looks is magnification." },
      { ask: "You see 5 cells across a width of 1000 µm. How long is one cell?", options: ["5 µm", "200 µm", "5000 µm"], answer: "200 µm", why: "1000 ÷ 5 = 200." },
      { ask: "Why does a red blood cell have no nucleus?", options: ["To leave more room to carry oxygen", "To make it heavier", "To help it to divide"], answer: "To leave more room to carry oxygen", why: "The shape and contents of a cell suit its job." },
    ],
    worksheet: "Label an animal cell, compare two microscopes and estimate cell size.",
  },
  chemicals: {
    ...chemicals, title: "Chemicals of life and enzymes", subject: "Biology", about: "Biology, Grade 10. Covers food chemicals, food tests and enzymes, in sub-strand 1.4, Chemicals of Life.",
    find: {
      stopAt: startOf(chemicals.scenes, "check") - 0.05, ask: "Each tube shows a food test at the end. Tap the tube that shows protein.", picture: "Four test tubes with liquids of different colours. Choose one.", answer: "violet-liquid", shapes: chemicalsParts,
      notes: { "dark-liquid": "Tube A is blue-black. Iodine shows that starch is there.", "red-liquid": "Tube B is orange-red. Benedict's solution shows a reducing sugar.", "violet-liquid": "Correct. The biuret test turns purple when there is protein.", "milky-liquid": "Tube D is cloudy white. This shows a lipid." },
    },
    quick: [
      { ask: "Which food chemical is mainly for growth and repair?", options: ["Protein", "Starch", "Water"], answer: "Protein", why: "Beans, eggs, fish and meat have protein." },
      { ask: "What is an enzyme?", options: ["A fat that stores energy", "A protein that speeds up a reaction", "A kind of sugar"], answer: "A protein that speeds up a reaction", why: "It is not used up, so it can work again." },
      { ask: "What happens to an enzyme when it gets too hot?", options: ["It works faster and faster", "Its active site changes shape", "It turns into sugar"], answer: "Its active site changes shape", why: "The substrate no longer fits. We say that the enzyme is denatured." },
      { ask: "Which mineral helps blood to carry oxygen?", options: ["Calcium", "Iron", "Iodine"], answer: "Iron", why: "Calcium makes bones strong." },
    ],
    worksheet: "Read an enzyme graph, match food tests to colours and explain denaturing.",
  },
};
