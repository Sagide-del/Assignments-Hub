import type { SeriesSheet } from "./genetics-sheets";

/** What goes on the printed page of each Grade 10 Biology lesson in strand 1.0. */
export const BIOLOGY_SHEETS: Record<string, SeriesSheet> = {
  intro: {
    title: "What is Biology?", instructions: "Watch the lesson first. Then answer without looking back.",
    picture: { ask: "Name the field that studies what each picture shows.", alt: "Four pictures: 1 a plant cell, 2 a beetle on a leaf, 3 bacteria, 4 DNA.", head: ["Picture", "Field", "What it studies"], rows: [["1", "Botany", "Plants"], ["2", "Zoology (or entomology)", "Animals (insects)"], ["3", "Microbiology", "Tiny living things"], ["4", "Genetics", "How features are passed on"]] },
    words: [["The study of living things", "Biology"], ["The study of living things and their surroundings", "Ecology"], ["The study of how the body is built", "Anatomy"], ["The study of how the body works", "Physiology"]],
    facts: [["Entomology is the study of insects.", "True"], ["Botany is the study of animals.", "False"], ["Biology helps us to prevent disease.", "True"], ["Your gender should decide your career.", "False"]],
    table: { ask: "Write one career that each field can lead to.", head: ["Field", "One career"], rows: [["Botany", "Crop scientist"], ["Zoology", "Animal health worker"], ["Microbiology", "Laboratory scientist"], ["Ecology", "Conservation officer"]] },
    explain: [["Choose one career in Biology that interests you. Which field does it use, and why would it suit you?", "Your own answer. It names a career, the right field, and a reason from your interest or ability."], ["Give two ways in which your family uses Biology every day.", "For example: storing food so that it does not rot, treating sick people or animals, planting good seed, keeping water clean."]],
  },
  specimens: {
    title: "Collecting specimens", instructions: "Watch the lesson first. Collect real specimens only with your teacher.",
    picture: { ask: "Name each numbered part of the trap and say what it does.", alt: "A cup sunk in the soil with a raised flat cover. Four parts are numbered.", head: ["Number", "Part", "What it does"], rows: [["1", "Cover", "Keeps out rain"], ["2", "Stones", "Hold the cover up"], ["3", "Rim", "Is level with the ground"], ["4", "Cup", "Holds the animals"]] },
    words: [["A living thing, or a part, collected to study", "Specimen"], ["It sucks up very small insects", "Pooter"], ["A collection of pressed plants", "Herbarium"], ["The liquid that keeps soft animals", "Ethanol"]],
    facts: [["A sweep net is used for flying insects.", "True"], ["Ethanol is safe near a flame.", "False"], ["The label shows the place and the date.", "True"], ["You should collect as many animals as you can.", "False"]],
    table: { ask: "Choose the best way to collect or keep each specimen.", head: ["Specimen", "Method"], rows: [["A butterfly on grass", "Sweep net"], ["A beetle that crawls at night", "Pitfall trap"], ["A flowering plant, to keep", "Press and mount it"], ["A soft worm, to keep", "Put it in ethanol"]] },
    explain: [["A class caught 24 ants, 9 beetles and 4 spiders in a pitfall trap. Can they say that no grasshoppers live there? Explain.", "No. The trap catches animals that crawl. Grasshoppers may live there but jump or fly, so they were not caught."], ["Why is a specimen without a label of little use?", "Nobody can know what it is, where it lived, when it was collected or who collected it, so it cannot be compared or checked."]],
  },
  cell: {
    title: "Inside the cell", instructions: "Watch the lesson first. The drawing is a model and is not to scale.",
    picture: { ask: "Name each numbered part and write its job.", alt: "An animal cell cut open. Five parts are numbered.", head: ["Number", "Part", "Job"], rows: [["1", "Nucleus", "Controls the cell"], ["2", "Mitochondrion", "Releases energy"], ["3", "Endoplasmic reticulum", "Moves proteins"], ["4", "Golgi body", "Packs proteins"], ["5", "Lysosome", "Digests waste"]] },
    words: [["How much bigger the image looks", "Magnification"], ["Seeing two close points as separate", "Resolution"], ["Small parts that make proteins", "Ribosomes"], ["Cells of one kind that work together", "Tissue"]],
    facts: [["An electron microscope shows living cells.", "False"], ["Plant cells have a cell wall.", "True"], ["A red blood cell has a nucleus.", "False"], ["Organs make up an organ system.", "True"]],
    table: { ask: "Work out the length of one cell.", head: ["Width seen, and cells across", "Length of one cell"], rows: [["2000 µm, 8 cells", "250 µm"], ["1500 µm, 10 cells", "150 µm"], ["400 µm, 5 cells", "80 µm"]] },
    explain: [["Explain how a root hair cell suits its job.", "It is long and thin, so it has a large surface that touches the soil and takes in water."], ["Why can a school microscope not show ribosomes?", "Ribosomes are too small. A light microscope cannot show gaps smaller than about 200 nanometres, but an electron microscope can."]],
  },
  chemicals: {
    title: "Chemicals of life", instructions: "Watch the lesson first. Do food tests only with your teacher.",
    picture: { ask: "What is happening to the enzyme at each letter?", alt: "A graph of the rate of reaction against temperature. A is on the rising part, B is at the top near 37 °C and C is near the bottom after the fall.", head: ["Letter", "What is happening"], rows: [["A", "The reaction gets faster as it warms"], ["B", "The best temperature, about 37 °C"], ["C", "The enzyme is denatured"]] },
    words: [["The part of the enzyme that the substrate fits", "Active site"], ["The mineral that makes bones strong", "Calcium"], ["Fats and oils", "Lipids"], ["Chemicals needed in small amounts for health", "Vitamins"]],
    facts: [["An enzyme is used up in the reaction.", "False"], ["Lipids store energy.", "True"], ["Each enzyme has a best pH.", "True"], ["Boiling makes enzymes work faster.", "False"]],
    table: { ask: "Write what you see when each food chemical is there.", head: ["Test", "What you see", "What it shows"], rows: [["Iodine solution", "Blue-black", "Starch"], ["Benedict's solution, warmed", "Orange-red", "Reducing sugar"], ["Biuret test", "Purple", "Protein"], ["Ethanol, then water", "Cloudy white", "Lipid"]] },
    explain: [["A learner boils saliva, cools it, and mixes it with starch. After a while iodine still turns blue-black. Explain why.", "Boiling denatured the enzyme in the saliva. Its active site changed shape, so it did not digest the starch."], ["Why does adding more and more substrate stop making the reaction faster?", "When every active site is busy, extra substrate has to wait. Only more enzyme would make it faster."]],
  },
};
