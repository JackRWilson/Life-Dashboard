export interface Fact { topic: string; text: string }

/** One a line: topic | fact. Each is shown for a day, in this order. */
const LIST = `
Animals | Octopuses have three hearts, and one of them stops beating while the animal swims.
Space | A day on Venus is longer than its year: it takes about 243 Earth days to spin once, but about 225 to circle the Sun.
Food | Botanically, bananas are berries, but strawberries are not.
History | Oxford was already a place of teaching in 1096, centuries before the Aztecs founded Tenochtitlan in 1325.
Body | Your body has about as many bacterial cells as human ones.
Animals | Wombats produce cube-shaped droppings.
Nature | A single bolt of lightning is about five times hotter than the surface of the Sun.
Language | The dot over a lowercase i or j is called a tittle.
Places | Canada has more lakes than any other country.
Food | Honey keeps so well that pots of it have been found in ancient Egyptian tombs.
Animals | A group of flamingos is called a flamboyance.
Space | Footprints left on the Moon could last millions of years, as there is no wind to blow them away.
Science | Water can exist as ice, liquid and vapor at the same time, at what is called its triple point.
History | Cleopatra lived closer in time to the first Moon landing than to the building of the Great Pyramid.
Animals | Sea otters often hold paws while they rest so they don't drift apart.
Body | You are slightly taller in the morning than in the evening, because your spine compresses during the day.
Places | Russia spans 11 time zones.
Nature | Bamboo can grow almost a meter in a single day.
Inventions | The first computer mouse, built in the 1960s, was made of wood.
Animals | Hummingbirds are the only birds that can truly fly backward.
Food | Carrots were often purple or yellow before orange ones became common in Europe.
Space | More than a million Earths would fit inside the Sun.
Language | "Set" has long been famous as one of the English words with the most meanings, with hundreds in the dictionary.
History | The shortest war on record, between Britain and Zanzibar in 1896, lasted less than an hour.
Animals | Cows have best friends and show more stress when they are separated.
Body | The smallest bone in your body, the stapes in your ear, is about 3 millimeters long.
Nature | Some bristlecone pines alive today are more than 4,500 years old.
Places | The Eiffel Tower can grow about 15 centimeters taller in summer as its iron expands.
Science | Glass is made mostly from melted sand.
Animals | A blue whale's heart can weigh around 180 kilograms, about as much as a motorcycle.
Food | Apples float because about a quarter of their volume is air.
Space | Saturn's average density is so low that it would float in water, if you could find a big enough tub.
Music | "Jingle Bells" was originally copyrighted under the title "One Horse Open Sleigh".
History | Ancient Romans used urine to clean clothes, because the ammonia in it lifts stains.
Animals | Sharks have been around longer than trees.
Numbers | A deck of 52 cards can be shuffled in more ways than there are atoms on Earth.
Places | The Dead Sea shore is the lowest dry land on Earth, more than 400 meters below sea level.
Body | Your stomach lining replaces itself every few days so that it doesn't digest itself.
Nature | Trees in a forest can be linked underground by networks of fungi.
Inventions | Bubble wrap was first intended to be textured wallpaper.
Animals | Penguins such as the Adélie give their mates pebbles for the nest.
Language | "Goodbye" is a shortened form of "God be with you".
Space | Light from the Sun takes about 8 minutes and 20 seconds to reach Earth.
Food | Peanuts are not nuts: they are legumes, like beans and lentils.
Animals | Crows can recognize human faces and remember them for years.
History | Woolly mammoths were still alive when the Great Pyramid was built.
Science | Hot water can sometimes freeze faster than cold water. It's called the Mpemba effect, and scientists still argue about it.
Places | Australia is wider than the Moon.
Body | Humans share about 60 percent of their genes with bananas in some recognizable form.
Animals | A snail can have thousands of tiny teeth.
Sports | Golf is one of the few sports played on the Moon: Alan Shepard hit two balls there in 1971.
Nature | An aspen grove in Utah called Pando is a single organism with tens of thousands of trunks.
Inventions | Velcro was inspired by burrs stuck to a dog's fur.
Animals | Butterflies taste with their feet.
Food | Pineapple contains an enzyme that breaks down protein, which is why it can make your mouth tingle.
Space | Neutron stars are so dense that a teaspoon of one would weigh billions of tons.
Language | "Alphabet" comes from alpha and beta, the first two Greek letters.
Places | Istanbul sits on two continents, Europe and Asia.
Body | The cornea has no blood vessels; it takes its oxygen straight from the air.
History | The Great Fire of London in 1666 destroyed over 13,000 houses, yet only a handful of deaths were recorded.
Animals | Giraffes and humans have the same number of neck bones: seven.
Science | Sound travels more than four times faster in water than in air.
Nature | The Amazon rainforest gets some of its phosphorus from dust blown over from the Sahara.
Numbers | In any group of 23 people, the odds are better than even that two share a birthday.
Food | Ketchup was sold as a medicine in the 1830s.
Animals | Male seahorses are the ones that carry and give birth to the young.
Space | Jupiter's Great Red Spot is a storm wider than Earth.
Inventions | The microwave oven came about after an engineer noticed a candy bar melting near his radar equipment.
Places | Iceland is one of the few places where you can walk between two tectonic plates.
Body | You can't usually tickle yourself, because your brain predicts the touch.
Animals | Elephants can hear through their feet, picking up rumbles that travel through the ground.
History | The Colosseum in Rome had a giant retractable awning to shade the crowd.
Language | A pangram is a sentence with every letter, such as "The quick brown fox jumps over the lazy dog".
Nature | Snowflakes usually have six sides because of how water molecules lock together.
Food | Chocolate was once money: the Aztecs used cacao beans to buy goods.
Animals | Dolphins have signature whistles that work much like names.
Space | There is a planet, 55 Cancri e, where a whole year lasts about 18 hours.
Science | A teaspoon of healthy soil can hold around a billion bacteria.
Places | Vatican City is the smallest country in the world, at under half a square kilometer.
Body | Babies are born with around 300 bones; adults have 206, because some fuse together.
Animals | Reindeer eyes change from gold in summer to blue in winter to cope with the dark.
Inventions | The first webcam watched a coffee pot at the University of Cambridge.
Nature | About half of the oxygen made on Earth comes from the ocean, mostly from plankton.
History | Before alarm clocks were common, some British workers paid a "knocker-up" to tap on their window.
Food | White chocolate has no cocoa solids, only cocoa butter.
Animals | A cat's purr usually falls between about 25 and 150 hertz.
Space | On Mars, sunsets look blue.
Language | "Muscle" comes from the Latin for "little mouse".
Places | Monaco is smaller than New York's Central Park.
Science | Diamonds and pencil lead are both made of carbon.
Animals | Polar bears have black skin under fur that is actually see-through, not white.
Sports | Tug of war was an Olympic event from 1900 to 1920.
Nature | A mature oak can produce thousands of acorns in a good year, but very few become trees.
Inventions | Post-it Notes began with a glue that was judged too weak to be useful.
Animals | Honeybees tell each other where flowers are by dancing.
Food | Vanilla comes from an orchid.
Space | The International Space Station circles Earth about 16 times a day.
History | Napoleon was about average height for his time, not short.
Numbers | A "jiffy" is a real unit; in electronics it has often meant one cycle of the power supply.
Places | Africa is the only continent that lies in all four hemispheres.
Animals | A mantis shrimp punches so fast that the water around its club briefly boils.
Body | Fingernails grow faster than toenails.
Science | Helium was discovered on the Sun before it was found on Earth.
Nature | Clouds look weightless, but an average cumulus holds about 500 tons of water.
Language | "Robot" comes from a Czech word for forced labor and first appeared in a 1920 play.
Animals | Sloths can hold their breath longer than many dolphins, for up to 40 minutes.
Food | Tomatoes were once feared as poisonous in parts of Europe.
Space | The Moon drifts away from Earth by about 3.8 centimeters every year.
Inventions | The first item sold with a scanned barcode was a pack of Wrigley's gum, in 1974.
History | Ancient Egyptians shaved off their eyebrows to mourn a cat, according to the Greek writer Herodotus.
Places | Norway's town of Longyearbyen doesn't see the Sun rise for more than three months each winter.
Animals | Goats have rectangular pupils, which give them a very wide view.
Body | Your heart beats around 100,000 times a day.
Nature | The largest living thing by area is a honey fungus in Oregon, covering several square kilometers.
Science | Lemons can power a tiny light: with two metals pushed in, the juice makes a simple battery.
Music | The world's oldest playable instruments include flutes made from bird bones about 9,000 years ago.
Animals | Tardigrades have survived being exposed to the vacuum of space.
Food | Cashews grow on the outside of a fruit called the cashew apple.
Space | Olympus Mons on Mars is about two and a half times as tall as Everest is above sea level.
Language | The word "quarantine" comes from the Venetian for "forty days".
Places | Mount Everest is the highest peak above sea level, but Mauna Kea is taller from base to top.
History | The Rosetta Stone carries the same decree in three scripts, which let scholars decode hieroglyphs.
Animals | Owls can't move their eyes, so they turn their heads up to about 270 degrees.
Inventions | The can opener was patented decades after the tin can.
Body | About a fifth of the oxygen you breathe is used by your brain.
Nature | Some mushrooms glow in the dark.
Science | Bananas are very slightly radioactive because of their potassium.
Animals | Ostriches' eyes are bigger than their brains.
Food | Saffron is the world's most expensive spice by weight, picked by hand from crocus flowers.
Space | Uranus rotates on its side.
Numbers | Zero can't be written in Roman numerals.
Places | Finland has around three million saunas for about 5.6 million people.
History | The Hundred Years' War lasted 116 years.
Animals | Ants have no lungs; they breathe through tiny holes in their sides.
Language | "Bookkeeper" is one of the very few English words with three double letters in a row.
Nature | Sunflower heads arrange their seeds in spirals that follow the Fibonacci numbers.
Inventions | The first traffic light, in London in 1868, was lit by gas. It exploded within weeks.
Body | Goosebumps are left over from when our ancestors had enough fur to fluff up.
Animals | Platypuses glow blue-green under ultraviolet light.
Food | Nutmeg is a seed, and the spice mace is the lacy covering around it.
Space | The Voyager 1 probe, launched in 1977, is the most distant object people have ever made.
Science | Lightning can turn sand into glass tubes called fulgurites.
Places | Lake Baikal in Siberia holds about a fifth of the world's unfrozen fresh surface water.
History | Vikings didn't wear horned helmets; the image comes largely from 19th-century opera costumes.
Animals | Pigeons can be trained to tell a Monet from a Picasso.
Sports | A regulation golf ball usually has between 300 and 500 dimples, which help it fly farther.
Nature | Venus flytraps count: a trap normally shuts only after two touches within about 20 seconds.
Language | The @ sign is called a "little snail" in Italian.
Body | You blink around 15 times a minute, usually without noticing.
Animals | Horses can sleep standing up, but need to lie down for deep sleep.
Food | The holes in Swiss cheese are called eyes.
Space | Space is silent, because there is almost no air to carry sound.
Inventions | The Slinky was invented when a naval engineer knocked a spring off a shelf.
Places | The Sahara is about as large as the United States.
History | In 1919, a wave of molasses flooded a Boston street after a storage tank burst.
Science | Ice is slippery partly because its surface has a thin, liquid-like layer.
Animals | Koala fingerprints look remarkably like human ones.
Nature | The smell after rain comes partly from a compound called geosmin, made by soil bacteria.
Numbers | 111,111,111 multiplied by itself is 12,345,678,987,654,321.
Food | Almonds are the seeds of a fruit closely related to the peach.
Animals | Jellyfish have no brain, heart or bones.
Space | Mercury has ice in craters near its poles, although it's the closest planet to the Sun.
Body | The skin is the body's largest organ.
Places | Japan has more than 14,000 islands, by a 2023 count.
Language | "OK" probably began in 1839 as a joke: short for "oll korrect".
History | The first known vending machine, in Roman Egypt, dispensed holy water for a coin.
Animals | Bats are the only mammals capable of true flight.
Science | Gold is so stretchy that a single gram can be drawn into a wire about two kilometers long.
Nature | Coral reefs cover well under one percent of the ocean floor but shelter about a quarter of its species.
Inventions | Play-Doh started out as a wallpaper cleaner.
Food | The fortune cookie as we know it was popularized in California, and has its roots in Japan.
Animals | A woodpecker's tongue wraps around the back of its skull.
Space | About 100 tons of dust and tiny meteoroids fall on Earth each day, by common estimates.
Body | Your ears and nose keep changing shape as you age, and tend to look larger.
Places | Bolivia's Salar de Uyuni, the largest salt flat, becomes a giant mirror after rain.
History | The Great Pyramid was the tallest building in the world for more than 3,800 years.
Animals | Rats laugh when tickled, at a pitch too high for us to hear.
Music | Beethoven kept composing after losing most of his hearing, including his Ninth Symphony.
Science | A full Moon is around ten times as bright as a half Moon, not twice.
Nature | Dragonflies catch their prey in the great majority of their attempts, among the best of all hunters.
Language | "Dreamt" and its relatives are almost the only common English words ending in "mt".
Animals | An Arctic tern can fly more than 70,000 kilometers in a year, from pole to pole and back.
Food | It takes about 40 liters of maple sap to make one liter of syrup.
Inventions | Early bicycles called "boneshakers" had wooden wheels with iron tires.
Space | The Milky Way is about 100,000 light-years across.
Places | Alaska is both the westernmost and, by crossing the 180° line, the easternmost state in the US.
Animals | Axolotls can regrow lost legs, and even parts of their hearts and brains.
`

export const FACTS: Fact[] = LIST.trim().split('\n').map((line) => {
  const [topic = '', text = ''] = line.split(' | ')
  return { topic, text }
})
