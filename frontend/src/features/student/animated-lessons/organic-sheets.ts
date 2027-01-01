import type { SeriesSheet } from "./genetics-sheets";

/** What goes on the printed page of each organic chemistry lesson, parts 2 to 9. */
export const ORGANIC_SHEETS: Record<string, SeriesSheet> = {
  crude: {
    title: "Crude oil and cracking", instructions: "Watch the lesson first. Then answer without looking back.",
    picture: { ask: "Name the fraction that leaves the tower at each level, and give one use.", alt: "A tower with five pipes, numbered 1 at the top to 5 at the bottom. It is hot at the bottom.", head: ["Level", "Fraction", "One use"], rows: [["1", "Gases", "Cooking"], ["2", "Petrol", "Cars"], ["3", "Kerosene", "Lamps or jet planes"], ["4", "Diesel", "Lorries or tractors"], ["5", "Bitumen", "Roads"]] },
    words: [["A mixture of many hydrocarbons, found under the ground", "Crude oil"], ["A part of crude oil with similar boiling points", "Fraction"], ["Breaking large alkanes into smaller molecules", "Cracking"], ["A substance that speeds up a reaction", "Catalyst"]],
    facts: [["The tower is hottest at the bottom.", "True"], ["Small molecules have high boiling points.", "False"], ["Cracking can give ethene.", "True"], ["Crude oil is one pure compound.", "False"]],
    table: { ask: "Each large alkane is cracked. Work out the missing product.", head: ["Cracking", "Missing product"], rows: [["C₁₀H₂₂ gives C₈H₁₈ and…", "C₂H₄"], ["C₁₂H₂₆ gives C₉H₂₀ and…", "C₃H₆"], ["C₈H₁₈ gives C₄H₁₀ and…", "C₄H₈"]] },
    explain: [["Explain why petrol and diesel leave the tower at different levels.", "Diesel has larger molecules with higher boiling points, so it condenses lower down. Petrol condenses higher up, where it is cooler."], ["Why do oil companies crack large fractions?", "We need more petrol and ethene than the tower gives. Cracking turns large molecules that we need less into smaller, useful ones."]],
  },
  isomer: {
    title: "Isomers and naming", instructions: "Watch the lesson first. In the pictures, each line is one bond.",
    picture: { ask: "Write the molecular formula and the name of each structure.", alt: "Four structures, A to D, drawn with every atom and bond.", head: ["Structure", "Formula", "Name"], rows: [["A", "C₄H₁₀", "Butane"], ["B", "C₄H₁₀", "2-methylpropane"], ["C", "C₅H₁₂", "2-methylbutane"], ["D", "C₄H₈", "But-2-ene"]] },
    words: [["Same molecular formula, different structure", "Isomers"], ["A branch with one carbon atom", "Methyl"], ["Isomers with the double bond in a different place", "Positional"], ["The alkane with the formula C₅H₁₂ and no branches", "Pentane"]],
    facts: [["Butane and 2-methylpropane are both C₄H₁₀.", "True"], ["Branched isomers boil at higher temperatures.", "False"], ["The longest chain gives the end of the name.", "True"], ["But-1-ene and but-2-ene are the same compound.", "False"]],
    table: { ask: "Describe the three isomers of C₅H₁₂.", head: ["Name", "Carbons in the longest chain", "Number of branches"], rows: [["Pentane", "5", "0"], ["2-methylbutane", "4", "1"], ["2,2-dimethylpropane", "3", "2"]] },
    explain: [["Pentane boils at 36 °C, but 2,2-dimethylpropane boils at about 10 °C. Explain why.", "The branched molecule is more compact, so the molecules touch less. The attraction between them is weaker and needs less energy to overcome."], ["A learner names a structure 3-methylbutane. What is wrong, and what is the correct name?", "The chain was numbered from the wrong end. The branch must get the lowest number, so it is 2-methylbutane."]],
  },
  making: {
    title: "Making hydrocarbons", instructions: "Watch the lesson first. Do not try these experiments without your teacher.",
    picture: { ask: "Name each numbered part of the apparatus.", alt: "A heated flask joined by a tube to a jar that stands upside down in a trough of water. Four parts are numbered.", head: ["Number", "Name"], rows: [["1", "Flask"], ["2", "Delivery tube"], ["3", "Gas jar"], ["4", "Trough of water"]] },
    words: [["Taking away water from a compound", "Dehydration"], ["A mixture that contains sodium hydroxide", "Soda lime"], ["The gas made from calcium carbide and water", "Ethyne"], ["The gas that ripens bananas", "Ethene"]],
    facts: [["These gases dissolve easily in water.", "False"], ["Sodium propanoate and soda lime give ethane.", "True"], ["Ethyne is prepared without heating.", "True"], ["The gases are safe to light in the laboratory.", "False"]],
    table: { ask: "Complete the table.", head: ["Gas", "What you mix", "Do you heat it?"], rows: [["Methane", "Sodium ethanoate and soda lime", "Yes"], ["Ethene", "Ethanol and concentrated sulphuric acid", "Yes, to about 170 °C"], ["Ethyne", "Calcium carbide and water", "No"]] },
    explain: [["Why must you take the delivery tube out of the water before you stop heating?", "The gas in the flask cools and shrinks. Cold water is sucked back into the hot glass, and the glass can crack."], ["A graph of gas volume against time is steep, and then flat. Explain both parts.", "At first there is plenty of each reactant, so the reaction is fast. Later one reactant is used up, so no more gas is made."]],
  },
  react: {
    title: "Reactions of hydrocarbons", instructions: "Watch the lesson first. Then answer without looking back.",
    picture: { ask: "Acidified potassium manganate(VII) was added to both tubes. One tube has ethane and the other has ethene.", alt: "Tube A is purple. Tube B is colourless.", head: ["Tube", "Gas in the tube", "How do you know?"], rows: [["A", "Ethane", "It stays purple"], ["B", "Ethene", "It turns colourless"]] },
    words: [["One atom takes the place of another", "Substitution"], ["Atoms join on and nothing is lost", "Addition"], ["Burning in oxygen", "Combustion"], ["A poisonous gas with no smell", "Carbon monoxide"]],
    facts: [["All hydrocarbons burn.", "True"], ["Alkanes react by addition.", "False"], ["Ethene reacts with bromine by addition.", "True"], ["A smoky flame has plenty of oxygen.", "False"]],
    table: { ask: "Name the type of reaction and one product.", head: ["Reactants", "Type of reaction", "One product"], rows: [["Methane and chlorine, in sunlight", "Substitution", "CH₃Cl or HCl"], ["Ethene and bromine", "Addition", "C₂H₄Br₂"], ["Propane and plenty of oxygen", "Combustion", "CO₂ or H₂O"]] },
    explain: [["Why is it dangerous to burn a jiko in a closed room?", "There is too little oxygen, so carbon monoxide forms. It is poisonous, and you cannot see or smell it."], ["Why do alkenes react more easily than alkanes?", "Alkenes have a double bond. It can open, so other atoms can join without any atom leaving."]],
  },
  alkanol: {
    title: "Alkanols", instructions: "Watch the lesson first. In the pictures, each line is one bond.",
    picture: { ask: "Name each alkanol and give its class.", alt: "Three structures, A to C, drawn with every atom and bond.", head: ["Structure", "Name", "Class"], rows: [["A", "Propan-1-ol", "Primary"], ["B", "Propan-2-ol", "Secondary"], ["C", "2-methylpropan-2-ol", "Tertiary"]] },
    words: [["Yeast turns glucose into ethanol", "Fermentation"], ["The attraction between OH groups", "Hydrogen bonding"], ["A very poisonous alkanol with one carbon", "Methanol"], ["The change from ethanol to ethanoic acid", "Oxidation"]],
    facts: [["Alkanols have the OH group.", "True"], ["Methanol boils at a lower temperature than methane.", "False"], ["Fermentation gives off carbon dioxide.", "True"], ["Small alkanols do not dissolve in water.", "False"]],
    table: { ask: "What happens when ethanol reacts in each way?", head: ["Ethanol and…", "What is made?", "What do you see?"], rows: [["Oxygen, when it burns", "Carbon dioxide and water", "A pale blue flame"], ["Sodium", "Hydrogen and sodium ethoxide", "Bubbles"], ["Warm acidified potassium dichromate", "Ethanoic acid", "Orange turns green"]] },
    explain: [["Give two ways in which drinking alcohol can harm a person.", "It harms the liver and the brain, and it can lead to addiction. Other correct answers are possible."], ["Why are illegal brews so dangerous?", "They can contain methanol. Even a small amount can cause blindness or death."]],
  },
  acid: {
    title: "Alkanoic acids and esters", instructions: "Watch the lesson first. In the pictures, each line is one bond.",
    picture: { ask: "Name each compound and say if it is an acid, an alkanol or an ester.", alt: "Three structures, A to C, drawn with every atom and bond.", head: ["Structure", "Name", "Kind of compound"], rows: [["A", "Ethanoic acid", "Acid"], ["B", "Ethanol", "Alkanol"], ["C", "Ethyl ethanoate", "Ester"]] },
    words: [["The COOH group", "Carboxyl"], ["A compound that often smells fruity", "Ester"], ["The acid in an ant bite", "Methanoic acid"], ["The acid in vinegar", "Ethanoic acid"]],
    facts: [["Ethanoic acid is a weak acid.", "True"], ["An ester forms from an acid and an alkanol.", "True"], ["Propanoic acid has two carbon atoms.", "False"], ["Ethanoic acid does not react with magnesium.", "False"]],
    table: { ask: "Write the products of each reaction of ethanoic acid.", head: ["Ethanoic acid and…", "Products"], rows: [["Magnesium", "Magnesium ethanoate and hydrogen"], ["Sodium hydroxide", "Sodium ethanoate and water"], ["Ethanol, with concentrated sulphuric acid", "Ethyl ethanoate and water"]] },
    explain: [["Two solutions have the same concentration. Hydrochloric acid has a pH of 1 and ethanoic acid has a pH of about 3. Explain why.", "All the hydrochloric acid splits up to give hydrogen ions. Only a few ethanoic acid molecules do, so there are fewer hydrogen ions."], ["Wine is left in an open bottle for some weeks. Why does it turn sour?", "Bacteria use oxygen from the air to oxidise the ethanol to ethanoic acid."]],
  },
  soap: {
    title: "Soaps and detergents", instructions: "Watch the lesson first. Then answer without looking back.",
    picture: { ask: "Name each numbered part. What does it mix with?", alt: "A soap molecule with a long zigzag part numbered 1 and a round end numbered 2.", head: ["Part", "Name", "Mixes with"], rows: [["1", "Tail", "Grease"], ["2", "Head", "Water"]] },
    words: [["Boiling a fat with an alkali to make soap", "Saponification"], ["A tiny ball of grease with heads around it", "Micelle"], ["What soap forms in hard water", "Scum"], ["Can be broken down by bacteria", "Biodegradable"]],
    facts: [["Soap is made from fats or oils.", "True"], ["Hard water has no dissolved ions.", "False"], ["Soapless detergents form scum.", "False"], ["Phosphates help algae to grow.", "True"]],
    table: { ask: "Compare the two types of detergent.", head: ["", "Soapy", "Soapless"], rows: [["Made from", "Fats or oils", "Compounds from crude oil"], ["In hard water", "Forms scum", "Forms no scum"], ["Effect on rivers", "Breaks down easily", "Some do not break down easily"]] },
    explain: [["Explain how soap takes grease off a plate.", "The tails go into the grease and the heads stay in the water. When you rub, the grease lifts off, surrounded by heads, and is rinsed away."], ["How can too much detergent in a river kill fish?", "Phosphates feed algae. When the algae die, bacteria rot them and use up the oxygen in the water, so the fish cannot breathe."]],
  },
  polymer: {
    title: "Polymers", instructions: "Watch the lesson first. Relative mass of ethene = 28.",
    picture: { ask: "Name each polymer and its monomer.", alt: "Three repeat units in brackets, A to C.", head: ["Structure", "Polymer", "Monomer"], rows: [["A", "Polyethene", "Ethene"], ["B", "Polypropene", "Propene"], ["C", "PVC", "Chloroethene"]] },
    words: [["One small unit of a polymer", "Monomer"], ["Monomers join and nothing is lost", "Addition"], ["Monomers join and a small molecule is lost", "Condensation"], ["A natural polymer in plant cell walls", "Cellulose"]],
    facts: [["Starch is a natural polymer.", "True"], ["Nylon 6,6 is an addition polymer.", "False"], ["Most synthetic polymers rot quickly.", "False"], ["Ethene has a double bond.", "True"]],
    table: { ask: "Polyethene chains have different lengths. Work out the number of monomers.", head: ["Relative mass of the chain", "Number of monomers"], rows: [["14,000", "500"], ["28,000", "1,000"], ["70,000", "2,500"]] },
    explain: [["Give two differences between addition and condensation polymerisation.", "In addition, double bonds open and the polymer is the only product. In condensation, two different monomers often join, and a small molecule such as water is lost."], ["Kenya banned plastic carrier bags in 2017. Give two reasons to use less plastic.", "Most plastics do not rot, so they collect in rivers and on land. Burning them can give off poisonous gases. Animals can also swallow them."]],
  },
};
