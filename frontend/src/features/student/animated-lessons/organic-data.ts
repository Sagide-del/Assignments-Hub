import acid from "./organic-acid-lesson.json";
import acidParts from "./organic-acid-parts.json";
import alkanol from "./organic-alkanol-lesson.json";
import alkanolParts from "./organic-alkanol-parts.json";
import crude from "./organic-crude-lesson.json";
import crudeParts from "./organic-crude-parts.json";
import isomer from "./organic-isomer-lesson.json";
import isomerParts from "./organic-isomer-parts.json";
import making from "./organic-making-lesson.json";
import makingParts from "./organic-making-parts.json";
import polymer from "./organic-polymer-lesson.json";
import polymerParts from "./organic-polymer-parts.json";
import react from "./organic-react-lesson.json";
import reactParts from "./organic-react-parts.json";
import soap from "./organic-soap-lesson.json";
import soapParts from "./organic-soap-parts.json";
import { startOf, type Lesson } from "./lesson-data";

type Topic = "crude" | "isomer" | "making" | "react" | "alkanol" | "acid" | "soap" | "polymer";
/** Organic chemistry, parts 2 to 9. Part 1 is the hydrocarbons lesson. */
export const ORGANIC: Record<Topic, Lesson> = {
  crude: {
    ...crude, title: "Organic chemistry: crude oil and cracking", subject: "Chemistry", about: "Chemistry, Grade 11. Covers fractional distillation of crude oil and cracking, in sub-strand 3.1, Hydrocarbons.",
    find: {
      stopAt: startOf(crude.scenes, "check") - 0.05, ask: "Tap the fraction that leaves near the top of the tower.", picture: "Four cards, each with one fraction and its use. Choose a card.", answer: "smallest-molecules", shapes: crudeParts,
      notes: { "largest-molecules": "Card A is bitumen. It has the largest molecules, so it leaves at the bottom.", "smallest-molecules": "Correct. Gases have the smallest molecules and the lowest boiling points.", "lorry-fuel": "Card C is diesel. It leaves lower down the tower.", "lamp-fuel": "Card D is kerosene. It leaves near the middle." },
    },
    quick: [
      { ask: "Why does the tower separate the fractions?", options: ["They have different boiling points", "They have different colours", "They react with each other"], answer: "They have different boiling points", why: "Each fraction condenses at the level where the temperature is right for it." },
      { ask: "What is cracking?", options: ["Joining small molecules", "Breaking large alkanes into smaller molecules", "Burning petrol"], answer: "Breaking large alkanes into smaller molecules", why: "Heat, usually with a catalyst, breaks the long chain." },
      { ask: "C₁₀H₂₂ cracks to give C₈H₁₈ and one other molecule. What is it?", options: ["C₂H₆", "C₂H₂", "C₂H₄"], answer: "C₂H₄", why: "10 − 8 = 2 carbons and 22 − 18 = 4 hydrogens, which is ethene." },
      { ask: "Which fraction is used to make roads?", options: ["Bitumen", "Kerosene", "Petrol"], answer: "Bitumen", why: "Bitumen has very large molecules. It is thick and sticky." },
    ],
    worksheet: "Label the tower, match fractions to uses and balance a cracking equation.",
  },
  isomer: {
    ...isomer, title: "Organic chemistry: isomers and naming", subject: "Chemistry", about: "Chemistry, Grade 11. Covers naming and isomerism, in sub-strand 3.1, Hydrocarbons. Also supports General Science 2.3, Hydrocarbons.",
    find: {
      stopAt: startOf(isomer.scenes, "check") - 0.05, ask: "Tap the structure that is an isomer of butane.", picture: "Four structures with every atom and bond. Choose one.", answer: "branched-four", shapes: isomerParts,
      notes: { "three-in-line": "Card A is propane, C₃H₈. It has only three carbons.", "branched-four": "Correct. Card B is 2-methylpropane. It is C₄H₁₀, like butane.", "five-in-line": "Card C is pentane, C₅H₁₂. It has five carbons.", "with-double-bond": "Card D is but-1-ene, C₄H₈. It has two hydrogens fewer." },
    },
    quick: [
      { ask: "What is the same in two isomers?", options: ["The molecular formula", "The structure", "The boiling point"], answer: "The molecular formula", why: "They have the same atoms, joined in a different way." },
      { ask: "How many isomers does C₅H₁₂ have?", options: ["Two", "Three", "Five"], answer: "Three", why: "Pentane, 2-methylbutane and 2,2-dimethylpropane." },
      { ask: "Which isomer of C₅H₁₂ has the lowest boiling point?", options: ["Pentane", "2-methylbutane", "2,2-dimethylpropane"], answer: "2,2-dimethylpropane", why: "It is the most compact, so the attraction between its molecules is the weakest." },
      { ask: "What do you do first when you name a branched alkane?", options: ["Find the longest carbon chain", "Count the hydrogens", "Name the branch"], answer: "Find the longest carbon chain", why: "The longest chain gives the end of the name." },
    ],
    worksheet: "Name four structures, draw isomers and explain a boiling-point graph.",
  },
  making: {
    ...making, title: "Organic chemistry: making hydrocarbons", subject: "Chemistry", about: "Chemistry, Grade 11. Covers the laboratory preparation of methane, ethane, ethene and ethyne, in sub-strand 3.1, Hydrocarbons. Also supports General Science 2.3, Hydrocarbons.",
    find: {
      stopAt: startOf(making.scenes, "check") - 0.05, ask: "Tap the pair that makes ethyne.", picture: "Four cards, each with two reactants. Choose a card.", answer: "no-heat-needed", shapes: makingParts,
      notes: { "salt-of-two-carbons": "Card A makes methane. The salt has two carbons and the alkane has one.", "alcohol-and-acid": "Card B makes ethene, by dehydration.", "no-heat-needed": "Correct. Calcium carbide and water give ethyne at once.", "salt-of-three-carbons": "Card D makes ethane." },
    },
    quick: [
      { ask: "Why can these gases be collected over water?", options: ["They hardly dissolve in it", "They are heavier than water", "They react with it"], answer: "They hardly dissolve in it", why: "Very little gas is lost in the water." },
      { ask: "What does concentrated sulphuric acid do to ethanol at about 170 °C?", options: ["Adds oxygen", "Takes away water", "Adds hydrogen"], answer: "Takes away water", why: "This is dehydration. It gives ethene." },
      { ask: "On a graph of gas volume against time, the line becomes flat. Why?", options: ["The gas is leaking", "The reaction is getting faster", "A reactant is used up"], answer: "A reactant is used up", why: "No more gas is made, so the volume stays the same." },
      { ask: "What do you do before you stop heating?", options: ["Take the delivery tube out of the water", "Add more acid", "Close the tube"], answer: "Take the delivery tube out of the water", why: "If not, cold water is sucked back and the hot glass can crack." },
    ],
    worksheet: "Label the apparatus, match each gas to its reactants and read a graph.",
  },
  react: {
    ...react, title: "Organic chemistry: reactions of hydrocarbons", subject: "Chemistry", about: "Chemistry, Grade 11. Covers combustion, substitution, addition and oxidation, in sub-strand 3.1, Hydrocarbons. Also supports General Science 2.3, Hydrocarbons.",
    find: {
      stopAt: startOf(react.scenes, "check") - 0.05, ask: "Tap the equation that shows addition.", picture: "Four equations. Choose one.", answer: "one-product", shapes: reactParts,
      notes: { "swap-of-atoms": "Card A is substitution. A chlorine atom takes the place of a hydrogen atom.", "burning-in-air": "Card B is complete combustion.", "one-product": "Correct. The two molecules join, and there is only one product.", "chain-breaks": "Card D is cracking." },
    },
    quick: [
      { ask: "Which gas forms when a fuel burns with too little oxygen?", options: ["Carbon monoxide", "Hydrogen", "Chlorine"], answer: "Carbon monoxide", why: "It is poisonous, and you cannot see or smell it." },
      { ask: "What does methane need to react with chlorine at room temperature?", options: ["Water", "Sunlight", "Salt"], answer: "Sunlight", why: "Light starts the substitution reaction." },
      { ask: "Purple acidified potassium manganate(VII) turns colourless with a gas. Which gas could it be?", options: ["Methane", "Ethane", "Ethene"], answer: "Ethene", why: "Ethene has a double bond, and it is oxidised." },
      { ask: "Which gives more heat for each mole that burns?", options: ["Butane", "Methane"], answer: "Butane", why: "Butane has four carbon atoms, so it gives more than three times as much heat." },
    ],
    worksheet: "Sort reactions, balance equations and explain a safety rule.",
  },
  alkanol: {
    ...alkanol, title: "Organic chemistry: alkanols", subject: "Chemistry", about: "Chemistry, Grade 12. Covers naming, classes, preparation, reactions, uses and the dangers of alcohol, in sub-strand 3.1, Alkanols. Also supports General Science, Alkanols, Alkanoic Acids and Esters.",
    find: {
      stopAt: startOf(alkanol.scenes, "check") - 0.05, ask: "Tap the tertiary alkanol.", picture: "Four structures with every atom and bond. Choose one.", answer: "three-neighbours", shapes: alkanolParts,
      notes: { "end-of-chain": "Card A is propan-1-ol. Its carbon with the OH is joined to one other carbon, so it is primary.", "middle-of-chain": "Card B is propan-2-ol. Its carbon with the OH is joined to two other carbons, so it is secondary.", "three-neighbours": "Correct. The carbon with the OH is joined to three other carbons.", "single-carbon": "Card D is methanol. It has only one carbon." },
    },
    quick: [
      { ask: "What does yeast make from glucose, without oxygen?", options: ["Ethanol and carbon dioxide", "Ethene and water", "Methane and oxygen"], answer: "Ethanol and carbon dioxide", why: "This is fermentation." },
      { ask: "Ethanol is warmed with acidified potassium dichromate. What colour change do you see?", options: ["Purple to colourless", "Orange to green", "Blue to red"], answer: "Orange to green", why: "The ethanol is oxidised to ethanoic acid." },
      { ask: "Why does methanol boil at a much higher temperature than methane?", options: ["It has more carbon atoms", "It has a double bond", "Its molecules are held by hydrogen bonds"], answer: "Its molecules are held by hydrogen bonds", why: "The OH groups attract each other strongly." },
      { ask: "What is the name of CH₃CH₂CH₂OH?", options: ["Propan-1-ol", "Propanoic acid", "Butan-1-ol"], answer: "Propan-1-ol", why: "It has three carbons, and the OH is on carbon 1." },
    ],
    worksheet: "Name and classify alkanols, complete reactions and explain the dangers of alcohol.",
  },
  acid: {
    ...acid, title: "Organic chemistry: alkanoic acids and esters", subject: "Chemistry", about: "Chemistry, Grade 12. Covers naming, preparation, reactions and esters, in the sub-strand Alkanoic Acids. Also supports General Science, Alkanols, Alkanoic Acids and Esters.",
    find: {
      stopAt: startOf(acid.scenes, "check") - 0.05, ask: "Tap the ester.", picture: "Four structural formulas. Choose one.", answer: "joined-by-oxygen", shapes: acidParts,
      notes: { "sour-two-carbons": "Card A is ethanoic acid. It ends in COOH.", "fermentation-product": "Card B is ethanol. It is an alkanol.", "joined-by-oxygen": "Correct. Card C is ethyl ethanoate, made from ethanoic acid and ethanol.", "salt-of-acid": "Card D is sodium ethanoate. It is a salt." },
    },
    quick: [
      { ask: "Which group do all alkanoic acids have?", options: ["COOH", "OH only", "C=C"], answer: "COOH", why: "It is called the carboxyl group." },
      { ask: "What is the name of CH₃CH₂COOH?", options: ["Ethanoic acid", "Propanoic acid", "Butanoic acid"], answer: "Propanoic acid", why: "It has three carbons, with the one in COOH." },
      { ask: "Ethanoic acid is added to a carbonate. Which gas is given off?", options: ["Hydrogen", "Oxygen", "Carbon dioxide"], answer: "Carbon dioxide", why: "Any acid with a carbonate gives a salt, water and carbon dioxide." },
      { ask: "Why is ethanoic acid a weak acid?", options: ["Only a few molecules give hydrogen ions", "It has only a little taste", "It has carbon in it"], answer: "Only a few molecules give hydrogen ions", why: "Most of its molecules stay whole in water." },
    ],
    worksheet: "Name acids and esters, complete reactions and compare a weak acid with a strong acid.",
  },
  soap: {
    ...soap, title: "Organic chemistry: soaps and detergents", subject: "Chemistry", about: "Chemistry, Grade 12. Covers soapy and soapless detergents, how they clean and their effect on the environment, in sub-strand 3.3, Detergents. Also supports General Science, Detergents.",
    find: {
      stopAt: startOf(soap.scenes, "check") - 0.05, ask: "Tap the picture of a micelle with grease inside it.", picture: "Four pictures of detergent molecules. Choose one.", answer: "heads-outside", shapes: soapParts,
      notes: { "tails-outside": "In card A the tails are outside. In water, the heads face out.", "heads-outside": "Correct. The tails are in the grease and the heads are in the water.", "single-molecule": "Card C is one detergent molecule.", "no-grease": "Card D has no detergent. It is only grease." },
    },
    quick: [
      { ask: "Which part of a soap molecule mixes with grease?", options: ["The tail", "The head"], answer: "The tail", why: "The tail is a long chain of carbon and hydrogen." },
      { ask: "What is saponification?", options: ["Soap joining with calcium ions", "Boiling a fat with an alkali to make soap", "Washing in hard water"], answer: "Boiling a fat with an alkali to make soap", why: "It gives soap and glycerol." },
      { ask: "Why does soap waste in hard water?", options: ["The water is too cold", "The soap evaporates", "It forms scum with calcium or magnesium ions"], answer: "It forms scum with calcium or magnesium ions", why: "This soap cannot clean until the ions are used up." },
      { ask: "How can phosphates in a detergent harm a river?", options: ["They feed algae", "They add oxygen", "They make water hard"], answer: "They feed algae", why: "When the algae die and rot, the oxygen drops and fish can die." },
    ],
    worksheet: "Label a soap molecule, compare two detergents and explain how soap cleans.",
  },
  polymer: {
    ...polymer, title: "Organic chemistry: polymers", subject: "Chemistry", about: "Chemistry, Grade 12. Covers addition and condensation polymers, their uses and their effect on the environment, in the sub-strand Polymers. Also supports General Science, Polymers.",
    find: {
      stopAt: startOf(polymer.scenes, "check") - 0.05, ask: "Tap the repeat unit of PVC.", picture: "Four repeat units in brackets. Choose one.", answer: "one-chlorine", shapes: polymerParts,
      notes: { "only-hydrogen": "Card A is polyethene. It has only hydrogen atoms on the chain.", "extra-carbon": "Card B is polypropene. It has a CH₃ group.", "one-chlorine": "Correct. PVC is made from chloroethene, so each unit has one chlorine atom.", "ring-group": "Card D is polystyrene. It has a C₆H₅ group." },
    },
    quick: [
      { ask: "What happens in addition polymerisation?", options: ["Double bonds open and monomers join", "Water is lost at each join", "A polymer breaks up"], answer: "Double bonds open and monomers join", why: "The polymer is the only product." },
      { ask: "Which polymer is made by condensation?", options: ["Polythene", "Nylon 6,6", "PVC"], answer: "Nylon 6,6", why: "Two monomers join, and a small molecule is lost at each join." },
      { ask: "A sample of polythene has a relative mass of 56,000. Ethene is 28. How many monomers are in a chain?", options: ["200", "1,500", "2,000"], answer: "2,000", why: "56,000 ÷ 28 = 2,000." },
      { ask: "Which of these is a natural polymer?", options: ["Cellulose", "Polystyrene", "Terylene"], answer: "Cellulose", why: "Plants make cellulose from glucose." },
    ],
    worksheet: "Draw repeat units, compare two kinds of polymerisation and count monomers.",
  },
};
