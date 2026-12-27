export interface Word { word: string; kind: string; say: string; meaning: string; example: string }

/** One a line: word | part of speech | how to say it | meaning | example. Each is shown for a day, in this order. */
const LIST = `
serendipity | noun | ser-en-DIP-i-tee | Finding something good without looking for it. | Meeting her new business partner on a delayed train was pure serendipity.
ephemeral | adjective | i-FEM-er-ul | Lasting only a very short time. | The cherry blossoms are ephemeral, gone within a week or two.
gregarious | adjective | gri-GAIR-ee-us | Fond of company; sociable. | Our gregarious neighbor knows everyone on the street.
laconic | adjective | luh-KON-ik | Using very few words. | His laconic reply was simply "Fine."
petrichor | noun | PET-ri-kor | The earthy smell of rain falling on dry ground. | She opened the window to let in the petrichor.
tenacious | adjective | tuh-NAY-shus | Holding on firmly; not giving up easily. | A tenacious runner, he finished despite the heat.
ubiquitous | adjective | yoo-BIK-wi-tus | Seeming to be everywhere at once. | Coffee shops are ubiquitous in this part of town.
candor | noun | KAN-der | Honesty and openness in speech. | I appreciated the candor of her feedback.
quixotic | adjective | kwik-SOT-ik | Idealistic in a hopelessly impractical way. | He had a quixotic plan to row across the ocean in a bathtub.
mellifluous | adjective | muh-LIF-loo-us | Sweet and smooth to hear. | The narrator's mellifluous voice nearly put me to sleep.
sonder | noun | SON-der | The realization that every passerby has a life as full as your own. | Sitting in the busy station, he was struck by sonder.
pragmatic | adjective | prag-MAT-ik | Dealing with things sensibly and practically. | Let's be pragmatic and fix the biggest leak first.
nascent | adjective | NAY-sunt | Just coming into existence; beginning to develop. | The nascent company worked out of a garage.
ameliorate | verb | uh-MEEL-yuh-rayt | To make something bad better. | New bike lanes helped ameliorate the traffic.
halcyon | adjective | HAL-see-un | Happy, calm and peaceful, often said of the past. | They remembered the halcyon summers at the lake.
fastidious | adjective | fa-STID-ee-us | Very careful about detail and cleanliness. | He is fastidious about sharpening his kitchen knives.
wanderlust | noun | WON-der-lust | A strong desire to travel. | One look at the map brought back her wanderlust.
obfuscate | verb | OB-fuh-skayt | To make something unclear or hard to understand. | The fine print seemed written to obfuscate the real cost.
sanguine | adjective | SANG-gwin | Optimistic, especially in a hard situation. | She stayed sanguine about the launch despite the setbacks.
zenith | noun | ZEE-nith | The highest point; the peak. | At the zenith of his career he played sold-out arenas.
ebullient | adjective | i-BUL-yunt | Overflowing with cheerful energy. | The ebullient crowd sang all the way home.
equanimity | noun | ek-wuh-NIM-i-tee | Calmness, especially under pressure. | She took the bad news with equanimity.
frugal | adjective | FROO-gul | Careful with money and resources; not wasteful. | A frugal cook makes soup from the leftovers.
cacophony | noun | kuh-KOF-uh-nee | A harsh mix of loud sounds. | A cacophony of car horns woke the whole block.
lucid | adjective | LOO-sid | Clear and easy to understand; thinking clearly. | He gave a lucid explanation of a tricky idea.
penchant | noun | PEN-chunt | A strong liking or habit. | My aunt has a penchant for loud hats.
resilient | adjective | ri-ZIL-yunt | Able to recover quickly from difficulty. | Prairie grasses are resilient and return after fire.
limerence | noun | LIM-er-uns | The state of being infatuated with someone. | It took months to tell limerence from love.
taciturn | adjective | TAS-i-turn | Quiet by nature; saying little. | The taciturn farmer nodded and went back to work.
perspicacious | adjective | pur-spi-KAY-shus | Quick to notice and understand things. | A perspicacious editor spotted the plot hole at once.
juxtapose | verb | JUK-stuh-pohz | To place side by side to show a contrast. | The exhibit juxtaposes old maps with satellite photos.
brevity | noun | BREV-i-tee | Shortness, especially in speech or writing. | The brevity of the meeting delighted everyone.
aplomb | noun | uh-PLOM | Confident calm in a demanding situation. | She handled the heckler with aplomb.
verdant | adjective | VUR-dunt | Green with growing plants. | The trail opened onto a verdant valley.
mercurial | adjective | mer-KYOOR-ee-ul | Changing mood quickly and unpredictably. | Working for a mercurial boss is tiring.
diligent | adjective | DIL-i-junt | Showing steady, careful effort. | Diligent practice made the piece sound easy.
zeitgeist | noun | TSYT-gyst | The spirit or mood of a particular time. | The song captured the zeitgeist of the sixties.
innocuous | adjective | i-NOK-yoo-us | Harmless; unlikely to offend. | It began with an innocuous question about lunch.
hubris | noun | HYOO-bris | Too much pride, often leading to a fall. | It was hubris to skip the practice run.
languid | adjective | LANG-gwid | Slow and relaxed, without energy. | We spent a languid afternoon in the hammock.
panacea | noun | pan-uh-SEE-uh | A cure for everything. | Exercise is good for you, but it is no panacea.
clandestine | adjective | klan-DES-tin | Done in secret. | They held clandestine meetings to plan the surprise party.
epiphany | noun | i-PIF-uh-nee | A sudden moment of understanding. | The answer came to him as an epiphany in the shower.
bucolic | adjective | byoo-KOL-ik | Relating to pleasant country life. | The painting shows a bucolic scene of sheep and hills.
capricious | adjective | kuh-PRISH-us | Changing suddenly without clear reason. | Mountain weather is capricious, so pack a jacket.
solace | noun | SOL-is | Comfort in a time of sadness. | He found solace in his garden.
erudite | adjective | ER-yoo-dyt | Having or showing great learning. | Her erudite lecture was full of surprising stories.
dearth | noun | durth | A lack or shortage of something. | There is a dearth of good parking downtown.
vivacious | adjective | vi-VAY-shus | Lively and full of spirit. | The vivacious host kept the party going.
meander | verb | mee-AN-der | To wander or follow a winding course. | The river meanders through the meadow.
esoteric | adjective | es-uh-TER-ik | Understood by only a few people. | He collects esoteric jazz recordings.
acumen | noun | AK-yuh-mun | The ability to judge well and quickly. | Her business acumen saved the shop.
nostalgia | noun | no-STAL-juh | A wistful longing for the past. | The smell of chalk filled him with nostalgia.
stoic | adjective | STOH-ik | Enduring hardship without complaint. | She was stoic through the long recovery.
plethora | noun | PLETH-er-uh | A very large amount; more than enough. | The menu offers a plethora of choices.
idyllic | adjective | eye-DIL-ik | Extremely pleasant, peaceful or picturesque. | They rented an idyllic cabin by a stream.
nonchalant | adjective | non-shuh-LAHNT | Casually calm and unconcerned. | He gave a nonchalant shrug and kept reading.
vicarious | adjective | vy-KAIR-ee-us | Experienced through someone else. | I got a vicarious thrill from her travel stories.
incandescent | adjective | in-kun-DES-unt | Glowing with heat; brilliantly bright. | The incandescent coals lit their faces.
magnanimous | adjective | mag-NAN-i-mus | Generous and forgiving, especially to a rival. | The champion was magnanimous in victory.
paucity | noun | PAW-si-tee | A smallness of number or amount. | A paucity of evidence stalled the case.
whimsical | adjective | WIM-zi-kul | Playfully quaint or fanciful. | The cafe is full of whimsical teapots.
arduous | adjective | AR-joo-us | Very difficult and tiring. | After an arduous climb, the view was worth it.
gossamer | noun | GOS-uh-mer | Something very light and delicate, like a cobweb. | The curtains were as thin as gossamer.
conundrum | noun | kuh-NUN-drum | A difficult and confusing problem. | Where to seat the in-laws was a real conundrum.
prudent | adjective | PROO-dunt | Wise and careful about the future. | It is prudent to save a little every month.
fortuitous | adjective | for-TOO-i-tus | Happening by chance, often a lucky one. | A fortuitous gap in the clouds revealed the eclipse.
reticent | adjective | RET-i-sunt | Unwilling to share thoughts or feelings. | He was reticent about his years abroad.
luminous | adjective | LOO-mi-nus | Giving off light; glowing. | The luminous dial is easy to read at night.
alacrity | noun | uh-LAK-ri-tee | Cheerful, eager readiness. | She accepted the invitation with alacrity.
gumption | noun | GUMP-shun | Initiative and spirited resourcefulness. | It took gumption to ask for the promotion.
vestige | noun | VES-tij | A small trace of something that has gone. | The arch is the last vestige of the old station.
placate | verb | PLAY-kayt | To make someone less angry. | He placated the toddler with a cracker.
austere | adjective | aw-STEER | Plain and severe, without comfort or decoration. | The monks' rooms were austere but peaceful.
labyrinth | noun | LAB-uh-rinth | A maze; something bewilderingly complex. | The old town is a labyrinth of alleys.
succinct | adjective | suk-SINKT | Expressed clearly in few words. | Keep the summary succinct.
camaraderie | noun | kah-muh-RAH-duh-ree | Friendship and trust within a group. | She missed the camaraderie of the team.
indelible | adjective | in-DEL-uh-bul | Impossible to remove or forget. | The trip left an indelible impression.
deft | adjective | deft | Quick and skillful. | With a few deft folds he made a paper crane.
exacerbate | verb | ig-ZAS-er-bayt | To make a problem worse. | Scratching will only exacerbate the itch.
respite | noun | RES-pit | A short period of rest or relief. | The shade gave a brief respite from the heat.
convivial | adjective | kun-VIV-ee-ul | Friendly, lively and enjoyable. | Dinner was a loud and convivial affair.
auspicious | adjective | aw-SPISH-us | Suggesting that things will go well. | Sunshine was an auspicious start to the wedding day.
malleable | adjective | MAL-ee-uh-bul | Easily shaped or influenced. | Gold is malleable enough to be beaten into thin leaf.
enigma | noun | i-NIG-muh | A person or thing that is hard to understand. | The author remains an enigma to her readers.
rudimentary | adjective | roo-duh-MEN-tuh-ree | Basic; limited to first principles. | I have a rudimentary grasp of Italian.
effervescent | adjective | ef-er-VES-unt | Bubbly, in drink or in personality. | Her effervescent laugh filled the room.
copious | adjective | KOH-pee-us | Large in quantity; plentiful. | He took copious notes during the lecture.
wistful | adjective | WIST-ful | Full of gentle, sad longing. | She gave the old house a wistful look.
galvanize | verb | GAL-vuh-nyz | To shock or excite into action. | The speech galvanized the volunteers.
cogent | adjective | KOH-junt | Clear, logical and convincing. | He made a cogent case for starting early.
nadir | noun | NAY-deer | The lowest point. | The team hit its nadir with ten straight losses.
altruism | noun | AL-troo-iz-um | Unselfish concern for others. | Donating a kidney to a stranger is real altruism.
jubilant | adjective | JOO-buh-lunt | Feeling or showing great joy. | Jubilant fans poured into the streets.
opaque | adjective | oh-PAYK | Not see-through; hard to understand. | The tax form was completely opaque to me.
perennial | adjective | puh-REN-ee-ul | Lasting or returning year after year. | Lost keys are a perennial problem in this house.
savvy | adjective | SAV-ee | Having practical knowledge and good judgment. | A savvy shopper waits for the sale.
trepidation | noun | trep-i-DAY-shun | Nervousness about something to come. | He opened the envelope with trepidation.
catharsis | noun | kuh-THAR-sis | Relief from releasing strong emotions. | Writing the letter was a catharsis, even unsent.
disparate | adjective | DIS-per-it | Very different from one another. | The band blends disparate styles into one sound.
hackneyed | adjective | HAK-need | Dull from overuse. | The film relies on a hackneyed twist.
idiosyncrasy | noun | id-ee-oh-SING-kruh-see | A habit or quirk peculiar to one person. | Eating pizza crust first is his idiosyncrasy.
myriad | noun | MEER-ee-ud | A countless or very great number. | The app has a myriad of settings.
poignant | adjective | POYN-yunt | Deeply and sadly moving. | The film ends on a poignant farewell.
bolster | verb | BOHL-ster | To support or strengthen. | A good night's sleep bolstered her confidence.
ostentatious | adjective | os-ten-TAY-shus | Showy, meant to impress. | He arrived in an ostentatious gold car.
tranquil | adjective | TRANG-kwil | Calm and quiet. | The lake is tranquil before sunrise.
kindle | verb | KIN-dul | To light a fire, or to arouse a feeling. | That first telescope kindled her love of astronomy.
garrulous | adjective | GAIR-uh-lus | Talking too much, especially about trivial things. | The garrulous barber told us his life story.
venerable | adjective | VEN-er-uh-bul | Respected because of age or wisdom. | They met beneath a venerable oak.
foible | noun | FOY-bul | A small weakness or quirk of character. | We love him, foibles and all.
abate | verb | uh-BAYT | To become less intense. | By evening the storm had abated.
surreptitious | adjective | sur-up-TISH-us | Done secretly so as not to be noticed. | She took a surreptitious glance at her phone.
quintessential | adjective | kwin-tuh-SEN-shul | Being the most perfect example of something. | It is the quintessential small-town diner.
ennui | noun | on-WEE | Weary boredom and dissatisfaction. | Sunday-evening ennui settled over the house.
discern | verb | di-SURN | To notice or make out, often with effort. | I could just discern a ship on the horizon.
impeccable | adjective | im-PEK-uh-bul | Without any fault. | Her timing was impeccable.
fervent | adjective | FUR-vunt | Showing passionate feeling. | He is a fervent supporter of the local team.
rejuvenate | verb | ri-JOO-vuh-nayt | To make fresh or youthful again. | A week by the sea rejuvenated them.
nuance | noun | NOO-ahns | A subtle difference in meaning, sound or feeling. | The actor caught every nuance of the part.
boisterous | adjective | BOY-ster-us | Noisy, energetic and cheerful. | Six boisterous puppies met us at the gate.
transient | adjective | TRAN-zee-unt | Lasting only a short time; passing through. | The dizziness was mild and transient.
coalesce | verb | koh-uh-LES | To come together into one whole. | Their scattered ideas coalesced into a plan.
dauntless | adjective | DAWNT-lis | Fearless and determined. | The dauntless climbers set out before dawn.
eloquent | adjective | EL-uh-kwunt | Fluent and persuasive in speech or writing. | He gave an eloquent toast to the couple.
murmuration | noun | mur-muh-RAY-shun | A flock of starlings, moving as one. | A murmuration swirled above the pier at dusk.
insipid | adjective | in-SIP-id | Lacking flavor or interest. | The soup was insipid until we added salt.
cajole | verb | kuh-JOHL | To persuade by coaxing or flattery. | They cajoled him into singing one more song.
steadfast | adjective | STED-fast | Firmly loyal or unwavering. | She was a steadfast friend for forty years.
rapport | noun | ra-POR | A warm relationship with mutual understanding. | The coach built a quick rapport with the players.
anachronism | noun | uh-NAK-ruh-niz-um | Something out of its proper time. | The knight's wristwatch is a funny anachronism.
burgeon | verb | BUR-jun | To grow or expand rapidly. | The town burgeoned after the railway arrived.
scintillating | adjective | SIN-tuh-lay-ting | Sparkling; brilliantly lively and clever. | The dinner conversation was scintillating.
umbrage | noun | UM-brij | Offense or annoyance. | He took umbrage at the joke about his cooking.
lithe | adjective | lythe | Thin, supple and graceful. | The lithe cat slipped through the railings.
tangible | adjective | TAN-juh-bul | Real enough to be touched or clearly seen. | The changes brought tangible results.
crepuscular | adjective | kri-PUS-kyuh-ler | Of twilight; active at dawn and dusk. | Rabbits are crepuscular, so look for them at sunset.
finesse | noun | fi-NES | Delicate skill. | She settled the argument with finesse.
aesthetic | adjective | es-THET-ik | Concerned with beauty or appearance. | The bridge has aesthetic as well as practical value.
quagmire | noun | KWAG-myr | Boggy ground; a situation hard to escape. | The project became a legal quagmire.
jovial | adjective | JOH-vee-ul | Cheerful and friendly. | A jovial guide led us around the castle.
elucidate | verb | i-LOO-si-dayt | To make clear; to explain. | Could you elucidate the second point?
superfluous | adjective | soo-PUR-floo-us | More than is needed. | Cut every superfluous word.
hygge | noun | HOO-guh | A Danish word for cozy, contented togetherness. | Candles, blankets and board games: pure hygge.
sagacious | adjective | suh-GAY-shus | Wise and showing good judgment. | Her sagacious advice kept us out of trouble.
gambol | verb | GAM-bul | To run or jump about playfully. | Lambs gamboled in the field.
defenestrate | verb | dee-FEN-uh-strayt | To throw someone or something out of a window. | I was tempted to defenestrate the printer.
affable | adjective | AF-uh-bul | Friendly and easy to talk to. | The affable driver told us where to eat.
immutable | adjective | i-MYOO-tuh-bul | Never changing. | Gravity is an immutable fact of cycling uphill.
reverie | noun | REV-uh-ree | A pleasant daydream. | The doorbell broke her reverie.
gallivant | verb | GAL-uh-vant | To go about seeking fun. | They spent the summer gallivanting around Spain.
intrepid | adjective | in-TREP-id | Fearless and adventurous. | The intrepid kayaker crossed the strait alone.
mundane | adjective | mun-DAYN | Ordinary and dull. | Even mundane chores go faster with music.
vex | verb | veks | To annoy or puzzle. | The last crossword clue vexed me all day.
propinquity | noun | pruh-PING-kwi-tee | Nearness in place, time or relationship. | Their friendship began with the propinquity of desks.
collywobbles | noun | KOL-ee-wob-ulz | A stomachache or nervous butterflies. | He gets the collywobbles before every speech.
amiable | adjective | AY-mee-uh-bul | Pleasant and good-natured. | We chatted in amiable fashion until the bus came.
lugubrious | adjective | luh-GOO-bree-us | Mournful, often in an exaggerated way. | The bloodhound had a lugubrious expression.
sycophant | noun | SIK-uh-funt | A person who flatters the powerful for gain. | The king was surrounded by sycophants.
iridescent | adjective | eer-i-DES-unt | Showing shifting rainbow colors. | The beetle's shell was an iridescent green.
palpable | adjective | PAL-puh-bul | So strong it seems it could be touched. | The tension in the room was palpable.
kerfuffle | noun | ker-FUF-ul | A fuss or commotion. | There was a kerfuffle over the last slice of cake.
rambunctious | adjective | ram-BUNGK-shus | Wildly noisy and hard to control. | Rainy days make the kids rambunctious.
concise | adjective | kun-SYS | Saying much in few words. | Write a concise subject line.
exuberant | adjective | ig-ZOO-ber-unt | Full of energy and excitement. | The dog gave us an exuberant welcome.
ruminate | verb | ROO-muh-nayt | To think deeply and at length. | He ruminated over the offer all weekend.
inexorable | adjective | in-EK-ser-uh-bul | Impossible to stop. | They watched the inexorable rise of the tide.
flabbergasted | adjective | FLAB-er-gas-tid | Utterly astonished. | I was flabbergasted to win the raffle.
liminal | adjective | LIM-uh-nul | In between two states or stages. | An empty airport at night is a liminal place.
benevolent | adjective | buh-NEV-uh-lunt | Kind and wishing to do good. | A benevolent stranger paid the bill.
truculent | adjective | TRUK-yuh-lunt | Quick to argue or fight. | The truculent goose guarded the path.
apricity | noun | uh-PRIS-i-tee | The warmth of the sun in winter. | They sat on the porch, enjoying the apricity.
harbinger | noun | HAR-bin-jer | A sign that something is coming. | The robin is a harbinger of spring.
meticulous | adjective | muh-TIK-yuh-lus | Extremely careful about details. | She keeps meticulous records of every run.
bamboozle | verb | bam-BOO-zul | To trick or confuse. | The magician bamboozled us again.
ineffable | adjective | in-EF-uh-bul | Too great to be put into words. | Seeing the canyon brought an ineffable joy.
parsimonious | adjective | par-suh-MOH-nee-us | Very unwilling to spend money. | The parsimonious landlord never fixed the heating.
redolent | adjective | RED-uh-lunt | Strongly smelling, or reminding, of something. | The kitchen was redolent of cinnamon.
audacious | adjective | aw-DAY-shus | Boldly daring. | It was an audacious shot from midfield.
lagniappe | noun | lan-YAP | A small extra gift, such as one given to a customer. | The baker added a cookie as lagniappe.
soporific | adjective | sop-uh-RIF-ik | Causing sleepiness. | A warm room and a big lunch are soporific.
convoluted | adjective | KON-vuh-loo-tid | Complicated and hard to follow. | The instructions were needlessly convoluted.
emulate | verb | EM-yuh-layt | To try to equal by imitating. | Young players emulate their heroes.
sublime | adjective | suh-BLYM | So beautiful or grand that it inspires awe. | The view from the summit was sublime.
nemesis | noun | NEM-uh-sis | A long-standing rival or cause of downfall. | The steep last hill is my nemesis.
persnickety | adjective | per-SNIK-i-tee | Fussy about small details. | He's persnickety about how towels are folded.
vicissitude | noun | vi-SIS-i-tood | A change of fortune, usually plural. | They stayed close through life's vicissitudes.
penultimate | adjective | pi-NUL-tuh-mit | Next to last. | November is the penultimate month of the year.
assuage | verb | uh-SWAYJ | To ease an unpleasant feeling. | A phone call assuaged her worries.
nefarious | adjective | nuh-FAIR-ee-us | Wicked or criminal. | The villain unveils his nefarious scheme.
sylvan | adjective | SIL-vun | Of or full of woods and trees. | The path winds through a sylvan glade.
tacit | adjective | TAS-it | Understood without being said. | They had a tacit agreement not to discuss work.
`

export const WORDS: Word[] = LIST.trim().split('\n').map((line) => {
  const [word = '', kind = '', say = '', meaning = '', example = ''] = line.split(' | ')
  return { word, kind, say, meaning, example }
})
