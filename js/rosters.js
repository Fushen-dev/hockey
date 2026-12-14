// ============================================================================
//  CHEL 27 — REAL ROSTERS
//  Edit this file to change teams, colours or players. Rosters reflect the
//  2025-26 season as best known and WILL drift as trades happen — just edit
//  the names, numbers, positions and ratings below.
//
//  Team row:  [abbr, city, nickname, primary, secondary, crestShape, emblem, arena]
//  Player:    [name, number, position, overall, age?]   (age is optional; omitted ages are estimated)
//    position = C, LW, RW, LD, RD or G. Order: C, LW, RW, LD, RD (top line),
//    then any extra skaters, then goalies (first goalie = default starter).
//  Crest shapes: shield roundel hex diamond banner
//  Emblems: wave tower hammer anchor peak bolt horns orbit flake flame star chevron crown
//  Arenas: harbor citadel foundry garden dome  (see ARENAS in data.js)
// ============================================================================

export const ROSTERS = [
  [['ANA', 'Anaheim', 'Ducks', '#FC4C02', '#111111', 'diamond', 'wave', 'dome'],
    [['Leo Carlsson', 91, 'C', 86], ['Cutter Gauthier', 61, 'LW', 85], ['Troy Terry', 19, 'RW', 86], ['Jackson LaCombe', 2, 'LD', 85], ['Radko Gudas', 7, 'RD', 83], ['Mason McTavish', 23, 'C', 86], ['Lukas Dostal', 1, 'G', 86], ['Petr Mrazek', 34, 'G', 80]]],
  [['BOS', 'Boston', 'Bruins', '#FFB81C', '#111111', 'shield', 'bolt', 'citadel'],
    [['Elias Lindholm', 28, 'C', 86], ['Pavel Zacha', 18, 'LW', 85], ['David Pastrnak', 88, 'RW', 94], ['Hampus Lindholm', 27, 'LD', 85], ['Charlie McAvoy', 73, 'RD', 90], ['Casey Mittelstadt', 11, 'C', 84], ['Jeremy Swayman', 1, 'G', 88], ['Joonas Korpisalo', 70, 'G', 80]]],
  [['BUF', 'Buffalo', 'Sabres', '#003087', '#FFB81C', 'roundel', 'chevron', 'harbor'],
    [['Tage Thompson', 72, 'C', 89], ['Zach Benson', 9, 'LW', 83], ['Alex Tuch', 89, 'RW', 87], ['Rasmus Dahlin', 26, 'LD', 92], ['Owen Power', 25, 'RD', 85], ['Ryan McLeod', 71, 'C', 82], ['Ukko-Pekka Luukkonen', 1, 'G', 85], ['Alex Lyon', 34, 'G', 80]]],
  [['CGY', 'Calgary', 'Flames', '#C8102E', '#F1BE48', 'shield', 'flame', 'foundry'],
    [['Nazem Kadri', 91, 'C', 86], ['Jonathan Huberdeau', 10, 'LW', 85], ['Matt Coronato', 27, 'RW', 84], ['MacKenzie Weegar', 52, 'LD', 87], ['Rasmus Andersson', 4, 'RD', 86], ['Mikael Backlund', 11, 'C', 84], ['Dustin Wolf', 32, 'G', 87], ['Devin Cooley', 1, 'G', 78]]],
  [['CAR', 'Carolina', 'Hurricanes', '#CC0000', '#111111', 'hex', 'orbit', 'dome'],
    [['Sebastian Aho', 20, 'C', 91], ['Andrei Svechnikov', 37, 'LW', 88], ['Seth Jarvis', 24, 'RW', 88], ['Jaccob Slavin', 74, 'LD', 89], ['Sean Walker', 26, 'RD', 83], ['Jordan Staal', 11, 'C', 84], ['Frederik Andersen', 31, 'G', 86], ['Pyotr Kochetkov', 52, 'G', 84]]],
  [['CHI', 'Chicago', 'Blackhawks', '#CF0A2C', '#111111', 'roundel', 'star', 'garden'],
    [['Connor Bedard', 98, 'C', 90], ['Tyler Bertuzzi', 59, 'LW', 84], ['Teuvo Teravainen', 86, 'RW', 84], ['Alex Vlasic', 72, 'LD', 85], ['Connor Murphy', 5, 'RD', 80], ['Frank Nazar', 91, 'C', 82], ['Spencer Knight', 30, 'G', 85], ['Arvid Soderblom', 40, 'G', 80]]],
  [['COL', 'Colorado', 'Avalanche', '#6F263D', '#236192', 'shield', 'peak', 'citadel'],
    [['Nathan MacKinnon', 29, 'C', 97], ['Artturi Lehkonen', 62, 'LW', 85], ['Martin Necas', 88, 'RW', 89], ['Devon Toews', 7, 'LD', 87], ['Cale Makar', 8, 'RD', 96], ['Brock Nelson', 11, 'C', 86], ['Mackenzie Blackwood', 39, 'G', 87], ['Scott Wedgewood', 41, 'G', 82]]],
  [['CBJ', 'Columbus', 'Blue Jackets', '#002654', '#CE1126', 'shield', 'star', 'garden'],
    [['Sean Monahan', 23, 'C', 85], ['Dmitri Voronkov', 10, 'LW', 84], ['Kirill Marchenko', 86, 'RW', 87], ['Zach Werenski', 8, 'LD', 93], ['Damon Severson', 78, 'RD', 82], ['Adam Fantilli', 11, 'C', 85], ['Elvis Merzlikins', 90, 'G', 83], ['Jet Greaves', 73, 'G', 80]]],
  [['DAL', 'Dallas', 'Stars', '#006847', '#8F8F8C', 'diamond', 'star', 'dome'],
    [['Roope Hintz', 24, 'C', 88], ['Jason Robertson', 21, 'LW', 91], ['Mikko Rantanen', 96, 'RW', 94], ['Miro Heiskanen', 4, 'LD', 93], ['Thomas Harley', 55, 'RD', 89], ['Wyatt Johnston', 53, 'C', 89], ['Jake Oettinger', 29, 'G', 89], ['Casey DeSmith', 1, 'G', 80]]],
  [['DET', 'Detroit', 'Red Wings', '#CE1126', '#FFFFFF', 'roundel', 'chevron', 'foundry'],
    [['Dylan Larkin', 71, 'C', 89], ['Alex DeBrincat', 93, 'LW', 88], ['Lucas Raymond', 23, 'RW', 88], ['Simon Edvinsson', 3, 'LD', 84], ['Moritz Seider', 53, 'RD', 88], ['Marco Kasper', 92, 'C', 82], ['John Gibson', 36, 'G', 85], ['Cam Talbot', 39, 'G', 81]]],
  [['EDM', 'Edmonton', 'Oilers', '#041E42', '#FF4C00', 'roundel', 'flame', 'foundry'],
    [['Connor McDavid', 97, 'C', 98], ['Zach Hyman', 18, 'LW', 86], ['Leon Draisaitl', 29, 'RW', 96], ['Mattias Ekholm', 14, 'LD', 86], ['Evan Bouchard', 2, 'RD', 89], ['Ryan Nugent-Hopkins', 93, 'C', 85], ['Stuart Skinner', 74, 'G', 82], ['Calvin Pickard', 30, 'G', 79]]],
  [['FLA', 'Florida', 'Panthers', '#041E42', '#C8102E', 'shield', 'horns', 'dome'],
    [['Aleksander Barkov', 16, 'C', 94], ['Carter Verhaeghe', 23, 'LW', 87], ['Matthew Tkachuk', 19, 'RW', 93], ['Gustav Forsling', 42, 'LD', 89], ['Aaron Ekblad', 5, 'RD', 87], ['Sam Reinhart', 13, 'C', 92], ['Sergei Bobrovsky', 72, 'G', 88], ['Vitek Vanecek', 41, 'G', 79]]],
  [['LAK', 'Los Angeles', 'Kings', '#111111', '#A2AAAD', 'shield', 'crown', 'dome'],
    [['Anze Kopitar', 11, 'C', 87], ['Kevin Fiala', 22, 'LW', 87], ['Adrian Kempe', 9, 'RW', 88], ['Mikey Anderson', 44, 'LD', 84], ['Drew Doughty', 8, 'RD', 85], ['Quinton Byfield', 55, 'C', 85], ['Darcy Kuemper', 35, 'G', 87], ['Anton Forsberg', 31, 'G', 80]]],
  [['MIN', 'Minnesota', 'Wild', '#154734', '#A6192E', 'hex', 'peak', 'garden'],
    [['Joel Eriksson Ek', 14, 'C', 87], ['Kirill Kaprizov', 97, 'LW', 95], ['Mats Zuccarello', 36, 'RW', 85], ['Jonas Brodin', 25, 'LD', 86], ['Brock Faber', 7, 'RD', 89], ['Marco Rossi', 23, 'C', 85], ['Filip Gustavsson', 32, 'G', 86], ['Jesper Wallstedt', 30, 'G', 82]]],
  [['MTL', 'Montréal', 'Canadiens', '#AF1E2D', '#192168', 'roundel', 'crown', 'citadel'],
    [['Nick Suzuki', 14, 'C', 89], ['Cole Caufield', 13, 'LW', 89], ['Ivan Demidov', 93, 'RW', 84], ['Lane Hutson', 48, 'LD', 89], ['Noah Dobson', 53, 'RD', 87], ['Kirby Dach', 77, 'C', 82], ['Sam Montembeault', 35, 'G', 85], ['Jakub Dobes', 75, 'G', 80]]],
  [['NSH', 'Nashville', 'Predators', '#FFB81C', '#041E42', 'diamond', 'horns', 'garden'],
    [['Steven Stamkos', 91, 'C', 86], ['Filip Forsberg', 9, 'LW', 89], ['Jonathan Marchessault', 81, 'RW', 85], ['Roman Josi', 59, 'LD', 91], ['Brady Skjei', 76, 'RD', 84], ['Ryan O\'Reilly', 90, 'C', 86], ['Juuse Saros', 74, 'G', 88], ['Justus Annunen', 29, 'G', 79]]],
  [['NJD', 'New Jersey', 'Devils', '#CE1126', '#111111', 'shield', 'horns', 'harbor'],
    [['Jack Hughes', 86, 'C', 93], ['Jesper Bratt', 63, 'LW', 90], ['Timo Meier', 28, 'RW', 86], ['Luke Hughes', 43, 'LD', 87], ['Dougie Hamilton', 7, 'RD', 87], ['Nico Hischier', 13, 'C', 90], ['Jacob Markstrom', 25, 'G', 86], ['Jake Allen', 34, 'G', 81]]],
  [['NYI', 'New York', 'Islanders', '#00539B', '#F47D30', 'roundel', 'anchor', 'harbor'],
    [['Bo Horvat', 14, 'C', 87], ['Anders Lee', 27, 'LW', 84], ['Kyle Palmieri', 21, 'RW', 83], ['Matthew Schaefer', 48, 'LD', 84], ['Ryan Pulock', 6, 'RD', 83], ['Mathew Barzal', 13, 'C', 87], ['Ilya Sorokin', 30, 'G', 90], ['David Rittich', 33, 'G', 80]]],
  [['NYR', 'New York', 'Rangers', '#0038A8', '#CE1126', 'shield', 'star', 'citadel'],
    [['Mika Zibanejad', 93, 'C', 87], ['Artemi Panarin', 10, 'LW', 92], ['Alexis Lafreniere', 13, 'RW', 86], ['Vladislav Gavrikov', 4, 'LD', 85], ['Adam Fox', 23, 'RD', 91], ['J.T. Miller', 8, 'C', 88], ['Igor Shesterkin', 31, 'G', 93], ['Jonathan Quick', 32, 'G', 79]]],
  [['OTT', 'Ottawa', 'Senators', '#C52032', '#111111', 'roundel', 'tower', 'citadel'],
    [['Tim Stutzle', 18, 'C', 91], ['Brady Tkachuk', 7, 'LW', 90], ['Drake Batherson', 19, 'RW', 86], ['Jake Sanderson', 85, 'LD', 90], ['Thomas Chabot', 72, 'RD', 86], ['Dylan Cozens', 24, 'C', 84], ['Linus Ullmark', 35, 'G', 87], ['Leevi Merilainen', 1, 'G', 79]]],
  [['PHI', 'Philadelphia', 'Flyers', '#F74902', '#111111', 'hex', 'wave', 'foundry'],
    [['Trevor Zegras', 46, 'C', 84], ['Matvei Michkov', 39, 'LW', 86], ['Travis Konecny', 11, 'RW', 88], ['Travis Sanheim', 6, 'LD', 85], ['Jamie Drysdale', 9, 'RD', 82], ['Sean Couturier', 14, 'C', 83], ['Dan Vladar', 80, 'G', 82], ['Samuel Ersson', 33, 'G', 81]]],
  [['PIT', 'Pittsburgh', 'Penguins', '#111111', '#FCB514', 'diamond', 'flake', 'foundry'],
    [['Sidney Crosby', 87, 'C', 92], ['Rickard Rakell', 67, 'LW', 85], ['Bryan Rust', 17, 'RW', 85], ['Ryan Graves', 27, 'LD', 80], ['Erik Karlsson', 65, 'RD', 87], ['Evgeni Malkin', 71, 'C', 85], ['Tristan Jarry', 35, 'G', 81], ['Arturs Silovs', 37, 'G', 79]]],
  [['SJS', 'San Jose', 'Sharks', '#006D75', '#111111', 'shield', 'wave', 'dome'],
    [['Macklin Celebrini', 71, 'C', 90], ['William Eklund', 72, 'LW', 84], ['Tyler Toffoli', 73, 'RW', 84], ['Dmitry Orlov', 9, 'LD', 82], ['Mario Ferraro', 38, 'RD', 80], ['Will Smith', 2, 'C', 84], ['Yaroslav Askarov', 30, 'G', 84], ['Alex Nedeljkovic', 33, 'G', 79]]],
  [['SEA', 'Seattle', 'Kraken', '#001628', '#99D9D9', 'hex', 'anchor', 'harbor'],
    [['Matty Beniers', 10, 'C', 85], ['Jared McCann', 19, 'LW', 86], ['Jordan Eberle', 7, 'RW', 84], ['Vince Dunn', 29, 'LD', 87], ['Brandon Montour', 62, 'RD', 86], ['Chandler Stephenson', 9, 'C', 83], ['Joey Daccord', 35, 'G', 86], ['Philipp Grubauer', 31, 'G', 80]]],
  [['STL', 'St. Louis', 'Blues', '#002F87', '#FCB514', 'roundel', 'chevron', 'garden'],
    [['Robert Thomas', 18, 'C', 89], ['Pavel Buchnevich', 89, 'LW', 85], ['Jordan Kyrou', 25, 'RW', 87], ['Cam Fowler', 17, 'LD', 85], ['Colton Parayko', 55, 'RD', 87], ['Brayden Schenn', 10, 'C', 84], ['Jordan Binnington', 50, 'G', 86], ['Joel Hofer', 30, 'G', 82]]],
  [['TBL', 'Tampa Bay', 'Lightning', '#002868', '#FFFFFF', 'roundel', 'bolt', 'dome'],
    [['Brayden Point', 21, 'C', 91], ['Jake Guentzel', 59, 'LW', 89], ['Nikita Kucherov', 86, 'RW', 96], ['Victor Hedman', 77, 'LD', 89], ['Erik Cernak', 81, 'RD', 83], ['Anthony Cirelli', 71, 'C', 87], ['Andrei Vasilevskiy', 88, 'G', 92], ['Jonas Johansson', 31, 'G', 78]]],
  [['TOR', 'Toronto', 'Maple Leafs', '#00205B', '#FFFFFF', 'roundel', 'star', 'citadel'],
    [['Auston Matthews', 34, 'C', 95], ['Matthew Knies', 23, 'LW', 86], ['William Nylander', 88, 'RW', 92], ['Morgan Rielly', 44, 'LD', 86], ['Chris Tanev', 8, 'RD', 84], ['John Tavares', 91, 'C', 87], ['Anthony Stolarz', 41, 'G', 86], ['Joseph Woll', 60, 'G', 84]]],
  [['UTA', 'Utah', 'Mammoth', '#71AFE5', '#090909', 'hex', 'peak', 'garden'],
    [['Clayton Keller', 9, 'C', 89], ['JJ Peterka', 77, 'LW', 86], ['Dylan Guenther', 11, 'RW', 87], ['Mikhail Sergachev', 98, 'LD', 89], ['John Marino', 6, 'RD', 83], ['Logan Cooley', 92, 'C', 87], ['Karel Vejmelka', 70, 'G', 85], ['Jaxson Stauber', 30, 'G', 78]]],
  [['VAN', 'Vancouver', 'Canucks', '#00205B', '#00843D', 'shield', 'wave', 'harbor'],
    [['Elias Pettersson', 40, 'C', 88], ['Jake DeBrusk', 74, 'LW', 84], ['Brock Boeser', 6, 'RW', 86], ['Quinn Hughes', 43, 'LD', 95], ['Filip Hronek', 17, 'RD', 85], ['Filip Chytil', 72, 'C', 82], ['Thatcher Demko', 35, 'G', 88], ['Kevin Lankinen', 32, 'G', 82]]],
  [['VGK', 'Vegas', 'Golden Knights', '#B4975A', '#333F48', 'shield', 'crown', 'dome'],
    [['Jack Eichel', 9, 'C', 93], ['Pavel Dorofeyev', 16, 'LW', 85], ['Mitch Marner', 93, 'RW', 93], ['Shea Theodore', 27, 'LD', 88], ['Noah Hanifin', 15, 'RD', 86], ['Tomas Hertl', 48, 'C', 86], ['Adin Hill', 33, 'G', 85], ['Akira Schmid', 40, 'G', 79]]],
  [['WSH', 'Washington', 'Capitals', '#C8102E', '#041E42', 'banner', 'star', 'citadel'],
    [['Dylan Strome', 17, 'C', 87], ['Alex Ovechkin', 8, 'LW', 89], ['Tom Wilson', 43, 'RW', 87], ['Jakob Chychrun', 6, 'LD', 86], ['John Carlson', 74, 'RD', 86], ['Pierre-Luc Dubois', 80, 'C', 85], ['Logan Thompson', 48, 'G', 88], ['Charlie Lindgren', 79, 'G', 82]]],
  [['WPG', 'Winnipeg', 'Jets', '#041E42', '#AC162C', 'roundel', 'bolt', 'harbor'],
    [['Mark Scheifele', 55, 'C', 89], ['Kyle Connor', 81, 'LW', 92], ['Gabriel Vilardi', 13, 'RW', 86], ['Josh Morrissey', 44, 'LD', 89], ['Neal Pionk', 4, 'RD', 84], ['Adam Lowry', 17, 'C', 83], ['Connor Hellebuyck', 37, 'G', 95], ['Eric Comrie', 1, 'G', 79]]]
];
