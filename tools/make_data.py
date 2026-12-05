# -*- coding: utf-8 -*-
"""Genera data/names.json: i 90 nomi della tombola + prompt di generazione immagine.

Fonte dei nomi: Google Doc "Giochi del trece" (cartella Drive "30esimo TRECE").
Il n. 37 era vuoto nel documento: e' stato riempito con "Il Trentenne".

Ogni voce: (numero, nome visualizzato, emoji di riserva, scena, foto di riferimento principale 1-7)
Le foto di riferimento sono quelle fornite dall'utente (soggetto = lo stesso uomo in tutte).
"""
import json, os

TEMPLATE = (
    "Funny, vivid, photorealistic party-game portrait, square composition. "
    "The subject is the man from the reference photos: keep his face, beard, eyes and hairstyle clearly recognizable. "
    "Scene: {scene} "
    "Humorous meme-like energy, saturated colors, subject centered and filling the frame, sharp focus. "
    "Absolutely no text, no letters, no captions, no watermark, no brand logos."
)

# (n, nome, emoji, scena, ref)
E = [
 (1, "Bricchione", "🌈", "He wears a dazzling rainbow-sequin jacket, a pink feather boa, glitter on his cheeks and huge star-shaped sunglasses, striking a fabulous pose at a joyful pride parade with confetti and rainbow flags everywhere. Celebratory and glamorous.", 1),
 (2, "Bricks", "🧱", "He is a builder in a yellow hard hat standing between towering stacks of red toy-style building bricks, proudly holding one giant brick above his head like a trophy.", 1),
 (3, "Bricofer", "🔧", "He is a DIY hardware-store clerk in an orange work vest with a tool belt, standing in a store aisle full of drills, paint cans and ladders, giving a confident thumbs up.", 2),
 (4, "O'Track", "🎤", "He is a swaggering trap-music artist in a shiny tracksuit with heavy gold chains and sunglasses, rapping into a studio microphone, neon lights and a mixing console behind him.", 3),
 (5, "Trece", "1️⃣3️⃣", "He is the star of a party surrounded by enormous golden balloons shaped like the number thirteen, wearing a sparkling party hat, confetti raining down, lucky black cat nearby.", 1),
 (6, "Rugo re del Sugo", "🍝", "He is a king in a golden crown and a red royal cape, wearing a chef apron, stirring a gigantic pot of bubbling tomato sauce with a wooden spoon, pasta and basil flying around, sauce splattered on his face.", 2),
 (7, "Rosaricci", "📿", "He wears a huge voluminous curly wig and a giant oversized rosary necklace, hands joined in comical prayer, in a candle-lit chapel with a heavenly beam of light on him.", 2),
 (8, "Christian Marinelli", "⚓", "He is a classic navy sailor in a white sailor uniform and cap, gripping a big wooden ship's wheel on the deck of a ship in a stormy sea with seagulls.", 1),
 (9, "Cartongesso", "🏗️", "He is a drywall installer covered head to toe in white plaster dust, carrying a huge plasterboard sheet in a half-finished apartment with metal studs, looking dusty and proud.", 4),
 (10, "O'Crack", "⚽", "He is an over-hyped football superstar in a sky-blue jersey and golden boots, arms wide in celebration after scoring in a packed stadium with flash photography and a golden trophy.", 1),
 (11, "Fanale", "💡", "He holds two glowing round car headlights in front of his eyes on a dark country road at night, dazzled by the beams, dramatic lens flares and fog.", 3),
 (12, "Il Gufo", "🦉", "He wears huge round owl-style glasses and a feathered brown cloak, perched like a wise owl on a mossy tree branch at night under a giant full moon, with real owls beside him.", 2),
 (13, "Brotini Audi", "🚘", "He is a slick luxury car salesman in a shiny suit and sunglasses leaning on a sleek silver sports sedan in a glass showroom, flashing a salesman smile and thumbs up.", 7),
 (14, "El Fiol de Raul", "🍼", "He is a grown man dressed as a giant baby in an oversized cute onesie with a bib, holding a baby bottle and a toy, sitting in a huge stroller, doing a spoiled pout.", 3),
 (15, "Tachipirina", "💊", "He looks feverish with flushed cheeks, a thermometer in his mouth, an ice pack on his head and a blanket over his shoulders, surrounded by giant white pills and tissue boxes.", 3),
 (16, "Transpallet", "📦", "He drives a hand pallet jack loaded with a tall stack of cardboard boxes in a huge warehouse, wearing a hi-vis vest and gloves, leaning forward with great effort.", 1),
 (17, "Swiffer", "🧹", "He is a cleaning hero in yellow rubber gloves and a frilly apron holding a long dust mop like a sword, the floor sparkling spotless behind him, dust bunnies fleeing.", 2),
 (18, "Mondrugo", "🎨", "His face and clothes are painted in bold red, yellow and blue blocks separated by thick black grid lines in the style of abstract modern art, standing in a minimalist white gallery.", 3),
 (19, "Grotte di Frasassi", "🕳️", "He is a spelunker in a helmet with a headlamp, exploring a giant illuminated underground cave full of huge stalactites and stalagmites, awestruck.", 1),
 (20, "Brickolage", "🔨", "He is a handyman covered in sawdust with a tool belt, a hammer in one hand and a power drill in the other, in a cluttered workshop with planks and paint everywhere, chaotic but smiling.", 4),
 (21, "Rugo Elkan", "🏢", "He is a wealthy corporate tycoon in an immaculate navy suit sitting at the head of a luxurious glass boardroom table with a city skyline behind him and a red sports-car model on the table.", 7),
 (22, "Rugoredo", "🦌", "He wears reindeer antlers and a glowing red clown nose, in a snowy Christmas forest with twinkling lights and a sleigh, looking festive and slightly ridiculous.", 3),
 (23, "Verstappen", "🏎️", "He stands on a motorsport podium in an orange racing suit with a helmet under his arm, spraying champagne with orange confetti and a cheering crowd behind him.", 1),
 (24, "Leclerc", "🔴", "He is a racing driver in a red race suit and helmet waving to a huge crowd of fans with red flags at a famous Italian circuit, a red racing car behind him.", 1),
 (25, "Mas Muscolo", "💪", "He is a cartoonishly muscular cleaning mascot with huge exaggerated biceps in a tight white tank top, holding a spray bottle and flexing in a sparkling bathroom with bubbles.", 4),
 (26, "Obey", "🐕", "He is rendered as a bold street-art stencil poster in red, black and cream halftone style, pointing straight at the viewer commandingly, pasted on a graffiti brick wall.", 1),
 (27, "Pips", "🎲", "He wears a tuxedo covered in white dice dots, surrounded by giant falling dice and floating dice pips, holding a pair of dice, glamorous casino lights.", 7),
 (28, "Giro Veloce", "⏱️", "He is a kart racer with a racing helmet leaning into a corner at high speed, motion blur, a purple stopwatch glowing in his hand and a checkered flag waving.", 1),
 (29, "Pepe Noir", "🕵️", "He is a film-noir detective in a trench coat and fedora in a rainy dark alley, holding a giant black pepper grinder, black-and-white scene with a single red pepper in vivid color.", 2),
 (30, "Gabriel Omar Batistuta", "⚡", "He is a 90s striker with long flowing hair in a sky-blue and white striped football shirt, making a machine-gun celebration with his hands, lightning in the stadium behind him.", 1),
 (31, "L'Uomo della Notte (Maurizio Biagiotti)", "🌙", "He is a stern nightclub bouncer in a black suit and sunglasses at night, arms crossed in front of a velvet rope and a glowing neon-lit entrance, holding a flashlight.", 1),
 (32, "Gareth Bale", "❤️", "He wears a red football kit, hair tied in a man-bun, forming a heart with his hands in celebration, a red dragon flag waving behind him in a stadium.", 3),
 (33, "O'Blitz", "🌩️", "He is lit by countless camera flashes and lightning bolts, hair standing straight up, electric sparks around his body, wide-eyed and electrified.", 3),
 (34, "Christian Sparanelli", "🎆", "He is a pyrotechnician in safety goggles and ear protection launching spectacular fireworks into a night sky, colorful explosions reflected in his face.", 1),
 (35, "Il Fulcro", "⚖️", "He is dressed as an ancient Greek scholar in a toga, balancing the whole Earth on a long wooden lever over a tiny pivot, dramatic classical painting vibe.", 2),
 (36, "Fulckrug", "🏋️", "He is a circus strongman in a leopard-print singlet and curly mustache lifting a giant barbell, balanced on a seesaw with a single tiny triangle fulcrum under it.", 4),
 (37, "Il Trentenne", "🎂", "He is comically aged: powdered gray hair, a wooden cane, a party hat, a cake with thirty candles in front of him and tired, dramatic eyes, back pain pose, balloons around.", 2),
 (38, "Tribunale", "⚖️", "He is a stern judge in a black robe and a white powdered wig banging a wooden gavel in a grand courtroom, the jury shocked behind him.", 1),
 (39, "Brick Fraidei", "🎃", "He wears a white hockey goalie mask pushed up on his forehead and a flannel shirt, holding a rubber chicken like a weapon, foggy lakeside summer camp at night, spooky but funny.", 1),
 (40, "Art Attack", "✂️", "He is a cheerful kids-TV craft host covered in paint, glue and glitter, holding scissors and a huge cardboard creation, a messy colorful craft studio around him.", 4),
 (41, "L'Uomo della Notte dentro Casa", "🥛", "He is caught at 2 a.m. in pajamas, lit only by the open fridge light, holding a whole mozzarella ball in his hands, mid-bite and guilty in a dark kitchen.", 3),
 (42, "Phinit Morris", "🎩", "He is a 1920s Wall Street tycoon with a top hat, monocle and a fur-collar coat, surrounded by stacks of cash and a ticker tape machine, art deco style.", 7),
 (43, "La Merda", "💩", "He wears a funny full-body brown swirled mascot costume with a smiley cartoon face, cartoon flies around him, in a grassy park, comically proud.", 3),
 (44, "Bricoletti", "🍪", "He is a baker in a tall chef hat with flour on his face, presenting a tray of tiny brick-shaped cookies and little cakes in a warm Italian pastry shop.", 7),
 (45, "Trecentoquattro", "🚗", "He is a 1970s guy with bell-bottoms, a big collar shirt and aviator glasses, leaning on a vintage small family sedan with a sunset and retro film grain.", 7),
 (46, "Rugoloide", "🤖", "He is a retro humanoid robot with chrome-silver painted skin, antennae, bolts on his neck, glowing eyes and mechanical joints, standing in a sci-fi robot factory.", 3),
 (47, "Brugo", "🐛", "He wears a fuzzy green caterpillar costume with many little legs and antennae, munching on a huge leaf in a sunny garden, macro-style droplets.", 4),
 (48, "Gerry d'Angelo", "😇", "He has a glowing halo and small white angel wings with a mischievous wink, proudly standing next to a pastel-pink vintage folding bicycle at golden hour in a quiet street.", 1),
 (49, "Dyson", "🌀", "He holds a sleek futuristic cordless vacuum cleaner like a lightsaber, hair blown backward by the suction, a futuristic white lab with purple lights behind him.", 3),
 (50, "Made of Money", "💸", "He wears a suit made entirely of banknotes with golden chains and a big cigar-free grin, throwing handfuls of cash into the air in front of a mansion pool.", 7),
 (51, "Brickoin", "🪙", "He holds a gigantic shiny golden coin engraved with a brick pattern, a rocket flying to the moon behind him and glowing neon charts, crypto-bro energy.", 1),
 (52, "Rugotrill", "🎢", "He sits in the front seat of a roller coaster at the highest drop, hands up, screaming with joy, hair blown back, blue sky and tracks everywhere.", 1),
 (53, "Brick della Malesia", "🌴", "He wears a colorful batik shirt holding a spiky durian fruit, with a futuristic twin-tower skyline and tropical palm trees behind him, humid golden light.", 2),
 (54, "Amaro del Brick", "🍷", "He is a distinguished gentleman in a velvet smoking jacket holding a bottle of dark herbal liqueur and a tiny glass, vintage Italian advertising illustration style with herbs and orange peel.", 7),
 (55, "Freebrick", "💥", "He bursts triumphantly through a red brick wall in an explosion of flying bricks and dust, broken chains on his wrists, arms wide, shouting with freedom.", 1),
 (56, "Q8", "⛽", "He is a gas-station attendant in blue and yellow overalls holding a fuel nozzle, a retro gas station and glowing pumps at dusk behind him.", 1),
 (57, "Pabrick", "🖼️", "He is a painter in a black beret and a striped sailor shirt, holding a palette, sitting in front of a cubist portrait, his own face partially cubist in style.", 2),
 (58, "Il Ragno", "🕷️", "He hangs upside-down in a huge dewy spider web in a garden at dawn, with eight limbs in a spider costume, macro photography lighting.", 3),
 (59, "Brick Lesnar", "🥊", "He is a huge wrestler in a black wrestling singlet and championship belt inside a ring, exaggerated powerful muscles, intense stare, roaring crowd and stage lights.", 4),
 (60, "Cangrugo", "🦘", "He wears kangaroo ears and a pouch on his belly with a small toy joey inside, red boxing gloves, jumping high in the Australian outback at sunset.", 4),
 (61, "Trapezzo", "🏋️", "He is a gym bodybuilder with absurdly huge mountain-shaped trapezius muscles reaching up to his ears, holding a protein shaker, tight t-shirt, dramatic gym lighting.", 4),
 (62, "Rugolandia", "🎡", "He is the mascot-mayor of a fantasy theme park in a colorful tailcoat and top hat, welcoming with open arms, a fairy-tale castle, Ferris wheel and balloons behind him.", 7),
 (63, "Spiderbrick", "🧱", "He clings to a red brick wall in a generic red-and-blue web-patterned superhero suit, mask pulled up to show his face, city skyline at night behind him.", 1),
 (64, "Mr INPS", "🗂️", "He is a stern bureaucrat in thick glasses and a gray cardigan behind a desk piled high with papers, a big rubber stamp raised, a long line of tired people behind him.", 3),
 (65, "Il King dei Dadi", "👑", "He is a casino king in a golden crown and a royal cape sitting on a throne made of giant dice, holding a dice scepter, red chips flying like confetti.", 7),
 (66, "Tresh", "🤘", "He is a thrash metal fan with a long headbanging wig, a studded leather vest and denim jacket, making the horns sign on a smoky stage with red and green lights.", 1),
 (67, "Il Billy", "📚", "He is surrounded by a flat-pack bookcase's wooden panels, screws and a tiny hex key, confused face holding an instruction sheet, half-assembled shelf collapsing behind him.", 3),
 (68, "Il Manipolatore", "🎭", "He is a dark puppet master with long strings in his fingers controlling tiny marionette people below him on a dramatic theater stage, sinister grin.", 2),
 (69, "Otranto", "🏖️", "He wears a white linen shirt and a straw hat, an Apulian whitewashed seaside town and turquoise crystal clear water behind him, holding a pastry and an espresso.", 2),
 (70, "Hormuz", "🛢️", "He is an oil-tanker captain in a white uniform and captain cap with binoculars on a ship's bridge, a huge tanker convoy on a golden-orange sea at sunset.", 1),
 (71, "Tridente", "🔱", "He is a sea god with a sparkling golden crown and a long gold trident rising from crashing waves, dramatic storm clouds and sea creatures around him.", 2),
 (72, "Batman", "🦇", "He wears a generic dark bat-themed caped costume with a cowl pushed back to show his face, standing on a gothic rooftop at night with a giant glowing bat-shaped searchlight in the clouds.", 1),
 (73, "Il Cavaliere Oscuro", "🛡️", "He is a medieval black knight in dark engraved plate armor with the visor open, on a black horse at a stormy castle gate, lightning and ravens.", 2),
 (74, "El Cannador", "🎪", "He is a human cannonball in a vintage helmet and goggles shot out of a huge circus cannon mid-air, a big top tent and crowd looking up, smoke trail.", 1),
 (75, "L'Intubbile", "🛡️", "He is a 1930s gentleman in a pinstripe suit and fedora calmly walking through chaos, protected by a golden glowing bubble shield while confetti and papers explode around him.", 7),
 (76, "Lombricks", "🪱", "He wears a pink segmented earthworm costume emerging from soil in a garden, holding a tiny red brick, shot from low angle with garden dew.", 4),
 (77, "Il Pavone", "🦚", "He is a proud strutting dandy with a huge iridescent peacock-feather tail fan behind him, a glittering blue-green suit and a chest-out pose in a royal garden.", 7),
 (78, "Il Personal", "🏃", "He is a personal trainer in a tight tank top with a whistle and a stopwatch, coaching with a loud shouting face in a modern gym with dumbbells and mirrors.", 4),
 (79, "Rugopatico", "🛋️", "He is an empathetic therapist in a cozy cardigan with a tissue box and a notepad, warm glowing hearts floating around him, an armchair and a cozy couch in a calm office.", 3),
 (80, "Rugolier", "🤺", "He is a swashbuckling musketeer with a big feathered hat, a lace collar and a thin sword, mid duel on a cobblestone street with torches at night.", 2),
 (81, "Ibiza Final Boss", "🎧", "He is a DJ on stage in a white linen shirt and huge sunglasses, giant neon crown, lasers and smoke, thousands of people with glowing sticks, epic final-boss poster energy.", 1),
 (82, "Nomade", "🐪", "He is a desert nomad wearing a turban and a flowing robe leading a camel across golden dunes at sunset, a backpack on his shoulder, wind blowing.", 1),
 (83, "Cooling Bricks", "🧊", "He lounges in sunglasses inside an igloo built from red ice bricks, holding a desk fan and a cold drink, frost on his beard, a heat wave outside.", 3),
 (84, "B&B (Botte e Bicchieri)", "🍻", "He is a jolly tavern host hugging a small oak barrel while carrying a huge stack of glass tankards and glasses, wooden tavern, warm light.", 7),
 (85, "Chi l'ha Visto", "🔍", "He awkwardly hides behind a potted plant and a bush trying to camouflage himself while a TV crew with cameras and a magnifying glass search the area.", 1),
 (86, "Diabolik", "🖤", "He wears a sleek black bodysuit and a black mask pulled up on his forehead, standing on a night rooftop with a sports car below and a full moon, comic-book thriller mood.", 1),
 (87, "Rogo", "🔥", "He stands in front of a huge crackling bonfire at a beach, roasting a sausage on a stick, sparks flying into the night sky, warm orange glow on his face.", 1),
 (88, "Christian Grey", "👔", "He is a sleek billionaire in an elegant grey three-piece suit and a grey tie, standing in a luxurious high-rise office with city lights at night, a helicopter outside.", 1),
 (89, "Tatanka", "🦬", "He is a rugged outdoorsman in a fur-collar jacket flexing in front of a huge charging bison on a prairie at sunrise, dust and dramatic light.", 4),
 (90, "Rugo Paz", "☮️", "He is a 1960s hippie with a flower crown and a tie-dye shirt making a peace sign, white doves flying and daisies everywhere, a colorful flower-power van behind him.", 2),
]

REFS = {1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7}

def main():
    here = os.path.dirname(os.path.abspath(__file__))
    out = os.path.join(here, "..", "data", "names.json")
    items = []
    assert [e[0] for e in E] == list(range(1, 91)), "numeri non consecutivi"
    for n, name, emoji, scene, ref in E:
        items.append({
            "n": n,
            "name": name,
            "emoji": emoji,
            "ref": ref,
            "file": "images/%02d.jpg" % n,
            "prompt": TEMPLATE.format(scene=scene),
        })
    with open(out, "w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False, indent=1)
    print("scritti", len(items), "elementi in", os.path.normpath(out))

if __name__ == "__main__":
    main()
