import type { Locale } from "./config";
import { TOUR_FAQS, type FAQ } from "../tourFaqs";

/**
 * Las FAQ por tour en inglés.
 *
 * Hasta el 14 ago 2026 la ficha de tour en inglés emitía `[]` en lugar de estas
 * preguntas (`locale === "en" ? [] : TOUR_FAQS[...]`), así que el JSON-LD
 * FAQPage inglés salía corto: se perdía la búsqueda por voz y la citación por
 * IA, que es justo donde un americano pregunta en frases completas.
 *
 * ⚠️ Van por **tour.id**, igual que `TOUR_FAQS` — NO por slug, al contrario de
 * `TOURS_EN` en `tours.en.ts`. Es la trampa de este archivo.
 *
 * ⚠️ No son traducciones literales: se reescribieron en inglés americano. Las
 * cifras (precios, temperaturas, horas, duraciones) se copian TAL CUAL del
 * español — ninguna es nueva.
 */
export const TOUR_FAQS_EN: Record<string, FAQ[]> = {
  "tour-eden-jardin": [
    {
      q: "What do I see here that I wouldn't see on the regular visit to Las Pozas?",
      a: "Three things. You go in an hour before it opens to the public, so the garden is empty. Areas that aren't part of the general route are opened for you, including the Studio House, where a poem written in Edward James's own hand is still on the wall. And you climb to the upper levels of the Bamboo Palace, which are closed on the regular visit.",
    },
    {
      q: "What time does it start?",
      a: "8:00 AM on Monday, Wednesday, Thursday and Friday; 7:00 AM on Saturday and Sunday. There is also a 5:00 PM departure from Wednesday through Monday. We confirm the exact time when you book the date, since it depends on the day.",
    },
    {
      q: "How many of us can go?",
      a: "Anywhere from 1 to 7 people. The cap comes from the garden itself: no more than 7 per experience, and on some structures you go up one at a time because of their load limits.",
    },
    {
      q: "What language is the tour in?",
      a: "English or Spanish, whichever you prefer. French and Italian can be requested in advance, subject to guide availability.",
    },
    {
      q: "Can I swim in the pools?",
      a: "No. Water activities aren't allowed on this experience — the garden is an Artistic Monument and National Heritage site, and the rules of the grounds prohibit it.",
    },
    {
      q: "Can I bring a drone or a tripod?",
      a: "No. The garden doesn't allow pets, drones or tripods, and management can turn away any object it considers a risk to the site or an obstruction on the paths. Photos with your camera or phone are fine.",
    },
    {
      q: "What if I need to change the date?",
      a: "You can, as long as you tell us 5 or more days ahead: the full amount is honored and you can use it on any available date within the next 6 months. With less than 5 days' notice, or if you don't show up, there is no change and no refund. If the weather forces a cancellation, we reschedule at no cost.",
    },
  ],
  "tour-rzr-xilitla": [
    {
      q: "Do I need a license or any experience to drive the RZR?",
      a: "No experience needed. We run you through a driving briefing first, and the RZR is easy to handle. An instructor guide leads the route ahead of you the whole way. The driver has to be 18 or older — and if you'd rather not drive, you can ride shotgun.",
    },
    {
      q: "Is the price per person or per vehicle?",
      a: "Per vehicle. Each unit is priced by route: from $1,600 MXN for the RZR 500 (2 adults + 1 child) on the Nanacatli route, up to the family Defender (6 adults + 2 children) or the premium Polaris Pro S. All of them include fuel, safety gear and a guide.",
    },
    {
      q: "Can kids come along?",
      a: "Yes, from age 12: that's the minimum age to ride the RZR, also as a passenger. Each unit has its own seats (the RZR 500 takes 2 adults and 1 minor; the family Defender, 6 adults and 2 minors). Tell us everyone's ages when you book so we assign you the right unit.",
    },
    {
      q: "Are transport and food included?",
      a: "No. The price covers the vehicle with fuel, the safety gear and the guide. You meet us at our base in Xilitla — getting there and any meals are on you.",
    },
    {
      q: "What should I bring?",
      a: "Clothes you don't mind ruining, closed-toe shoes, sunscreen and a full change of clothes. You will finish this covered in mud. That's the point.",
    },
    {
      q: "How long does the ride take?",
      a: "Depends on the route: Nanacatli is 2 hours (the most popular, and the right call for first-timers), Miradores 3 hours, and Nacimiento or Trinidad 5 hours each. On the Nacimiento route we lend you a kayak and life jacket for the spring.",
    },
  ],
  "tour-rafting-tampaon": [
    {
      q: "Is rafting safe if I can't swim?",
      a: "Yes. You wear a life jacket and helmet for the entire descent, and your certified guide rides in the raft with you. Just tell them before you get in so they can put you in the best spot in the boat.",
    },
    {
      q: "Do I need previous experience?",
      a: "No. Class III rapids are the sweet spot between a real thrill and beginner-friendly. Before you touch the water you get a full safety and paddling briefing.",
    },
    {
      q: "What happens if the river is too high to run?",
      a: "Your safety comes first. If the river isn't in shape — most likely in the rainy season, July through September — we tell you in advance and either reschedule or offer you a different activity.",
    },
    {
      q: "Can I bring my GoPro?",
      a: "Yes, but only on a chest or helmet mount. Handheld isn't allowed: both hands need to be free to paddle and to hold the safety lines.",
    },
    {
      q: "What should I bring?",
      a: "A swimsuit or clothes you don't mind soaking, water shoes or sneakers you can get wet (wear socks to avoid blisters), biodegradable sunscreen, and a full change of dry clothes for the ride back.",
    },
    {
      q: "Where does the tour start? Is transport included?",
      a: "Included — we pick you up at your hotel in Ciudad Valles or Xilitla, round trip. You just show up ready to paddle.",
    },
    {
      q: "Are meals included?",
      a: "Yes, your booking includes one meal — before or after the descent, whichever you prefer.",
    },
  ],
  "tour-rappel-tamul": [
    {
      q: "Do I need rappelling experience?",
      a: "No. The first descent is fully guided, and most of our visitors have never rappelled before. Our high-mountain guides walk you through the technique before you go over the edge.",
    },
    {
      q: "Is transport included?",
      a: "Yes — the round-trip transfer from your lodging in Ciudad Valles or Xilitla is included, and from there we head to the river landing. Breakfast is included too; lunch isn't.",
    },
    {
      q: "Do photos and video cost extra?",
      a: "No, they're included: your descent is filmed with a GoPro 13 and with drone video, at no additional cost.",
    },
    {
      q: "What gear do I need to bring?",
      a: "We supply all the safety equipment — harness, helmet, gloves and ropes. You bring comfortable athletic clothes you can get wet, closed-toe shoes with a solid sole, and sunscreen.",
    },
    {
      q: "How long does it take?",
      a: "Between 3 and 5 hours, depending on group size and weather conditions.",
    },
  ],
  "tour-rappel-cepillo": [
    {
      q: "Do I need rappelling experience?",
      a: "No. Before going down, the instructor fits your gear and gives you the safety briefing: how to descend, how to brake and what to do at every step. The instructor holds a DC-3 certificate in work at height and rope access (Mexican standard NOM-009-STPS-2011).",
    },
    {
      q: "Is there an age or weight limit?",
      a: "Yes: ages 12 and up, and up to 100 kg per person. Tell us each person's age and weight when you book.",
    },
    {
      q: "What's included?",
      a: "Round-trip transfer from your lodging in Xilitla or Ciudad Valles, breakfast, safety gear, the briefing and the instructor. Your guide takes photos and video during the day. Lunch and dinner aren't included.",
    },
    {
      q: "What's the minimum group size?",
      a: "You can book from 1 person. Going alone, you pay the regular price plus MXN $700; from 2 people, everyone pays the regular price.",
    },
    {
      q: "How deep is El Cepillo sinkhole?",
      a: "Its first drop is more than 120 meters, according to the Mexican cavers' cave registry. At the bottom there's a pool of water and rock formations: stalactites and stalagmites.",
    },
  ],
  "tour-rappel-huahuas": [
    {
      q: "Do I need rappelling experience?",
      a: "No. Before going down, the instructor fits your gear and gives you the safety briefing: how to descend, how to brake and what to do at every step. The instructor holds a DC-3 certificate in work at height and rope access (Mexican standard NOM-009-STPS-2011).",
    },
    {
      q: "Is there an age or weight limit?",
      a: "Yes: ages 12 and up, and up to 100 kg per person. Tell us each person's age and weight when you book.",
    },
    {
      q: "What's included?",
      a: "Round-trip transfer from your lodging in Xilitla or Ciudad Valles, breakfast, safety gear, the briefing and the instructor. Your guide takes photos and video during the day. Lunch and dinner aren't included.",
    },
    {
      q: "What's the minimum group size?",
      a: "You can book from 1 person. Going alone, you pay the regular price plus MXN $700; from 2 people, everyone pays the regular price.",
    },
    {
      q: "How deep is the Huahuas sinkhole?",
      a: "It's 478 meters deep, according to the Association for Mexican Cave Studies survey (1977–1978): one of the deepest abysses in Mexico and a state Natural Monument.",
    },
  ],
  "tour-rappel-golondrinas": [
    {
      q: "Do I need rappelling experience?",
      a: "No. Before going down, the instructor fits your gear and gives you the safety briefing: how to descend, how to brake and what to do at every step. The instructor holds a DC-3 certificate in work at height and rope access (Mexican standard NOM-009-STPS-2011).",
    },
    {
      q: "Is there an age or weight limit?",
      a: "Yes: ages 12 and up, and up to 100 kg per person. Tell us each person's age and weight when you book.",
    },
    {
      q: "What's included?",
      a: "Round-trip transfer from your lodging in Xilitla or Ciudad Valles, breakfast, safety gear, the briefing and the instructor. Your guide takes photos and video during the day. Lunch and dinner aren't included.",
    },
    {
      q: "What's the minimum group size?",
      a: "You can book from 1 person. Going alone, you pay the regular price plus MXN $700; from 2 people, everyone pays the regular price.",
    },
    {
      q: "Can you go down all year round?",
      a: "No. Descents only happen once the birds have left the sinkhole and when the community allows it; they close during nesting season. When you book we confirm your date is open — and if it isn't, you aren't charged.",
    },
    {
      q: "Is this the same as the Cave of Swallows visit?",
      a: "No. On the visit you watch the birds come out from the rim. On this tour you rappel the 376-meter free fall all the way to the bottom.",
    },
  ],
  "tour-tamul": [
    {
      q: "Can I do this if I can't swim?",
      a: "Yes. Everyone wears a life jacket for the entire trip. Swimming isn't a requirement.",
    },
    {
      q: "What time do we leave?",
      a: "We pick you up around 8:00 AM and you're back between 8:00 and 9:00 PM. The night before, between 8 and 9 PM, your guide messages you on WhatsApp with your exact pickup time.",
    },
    {
      q: "What happens if it rains?",
      a: "We run in light rain: the jungle looks better wet. But if Tamul closes because of the river level, the whole tour is called off — Tamul, the Water Cave and the sinkhole. In that case we offer you El Meco or another option of the same level, and if none of them works for you, you choose a full refund or a free change of date.",
    },
  ],
  "tour-edward-james": [
    {
      q: "Is there an age limit at Las Pozas?",
      a: "No, but the ground is uneven throughout. For children under 5 we'd keep a close hand on them.",
    },
    {
      q: "Does the guide speak English?",
      a: "Our guides are NOM-09 certified and handle basic English on a shared departure. If you want one who speaks it fluently, tick «I'd like an English-speaking guide» when you book — it's free — and we'll arrange it; if we don't have one that day, we'll tell you on WhatsApp beforehand.",
    },
    {
      q: "How long do we spend at each stop?",
      a: "About an hour and a half guided at Las Pozas, 1 hour at Huichihuayán, and around 45 minutes at each of the other two stops. From Xilitla you're done between 4:30 and 5:00 PM; if you're coming from Ciudad Valles, you're back around 6:00–7:00 PM.",
    },
  ],
  "tour-meco": [
    {
      q: "Can I swim at every waterfall?",
      a: "Yes. Every pool on this tour is swimmable, and a life jacket is included.",
    },
    {
      q: "Is lunch included?",
      a: "Breakfast is included; midday lunch isn't — there are places to eat along the route.",
    },
    {
      q: "Is this suitable for older travelers?",
      a: "Yes, the difficulty is low. Reaching the lookouts is a short, flat walk.",
    },
  ],
  "tour-minas-micos": [
    {
      q: "Is it safe to bring small children?",
      a: "Yes — this is one of our most family-friendly tours. Life jackets for everyone.",
    },
    {
      q: "Are Minas Viejas and Micos close together?",
      a: "They're on the same route, about 40 minutes apart by car. We cover both in one day.",
    },
    {
      q: "Is the water very cold?",
      a: "Between 18 and 22°C (64–72°F). Refreshing, not freezing. Most people love it.",
    },
  ],
  "tour-puente-dios": [
    {
      q: "Can children go into Puente de Dios?",
      a: "Yes, with a mandatory life jacket. Because of the stairs, we recommend it for children over 5.",
    },
    {
      q: "How cold is the water?",
      a: "Between 18 and 22°C (64–72°F) — refreshing, not freezing. Most people love it.",
    },
    {
      q: "Does Hacienda Los Gómez cost extra?",
      a: "No, it's included in the tour price.",
    },
  ],
  // Los tres recorridos nuevos: mismas preguntas y mismo orden que en
  // `tourFaqs.ts`, y la misma regla — sin horas, precios, cupos ni edad mínima.
  "tour-gruta-xilo": [
    {
      q: "Why is Xilo Cave done at night?",
      a: "Because that's half the experience. Without the noise or the heat of the day, the 15 to 20 minute walk through the jungle is already done by headlamp, and inside the cave all that exists is the circle of light from your lamp. At the end, at the natural jacuzzis, lamps go off for a few minutes so you can listen to the cave in silence.",
    },
    {
      q: "How hard is the Xilo Cave tour?",
      a: "Moderate. First you walk 15 to 20 minutes through the jungle to the mouth of the cave; inside you cover about 900 metres over wet rock, with wide stretches where you walk upright and stretches where you have to crouch. You move slowly, in a small group, and before going in the guide explains where to step.",
    },
    {
      q: "Is it OK if I'm claustrophobic?",
      a: "We wouldn't recommend it. There are wide stretches where you walk upright, but also stretches where you have to crouch, and all of it is by the light of your headlamp. If you suffer from claustrophobia, this isn't the tour for you.",
    },
    {
      q: "Will I get wet?",
      a: "Plan on it. Some passages have water, you walk on wet rock inside the cave, and the route ends at natural jacuzzis: pools of crystal-clear water formed inside the cave itself. Wear closed shoes with grip that can get wet, and bring a full change of dry clothes for the ride back.",
    },
    {
      q: "When do I get my helmet and headlamp?",
      a: "At the start, when we pick you up at your lodging — not at the cave entrance — so you do the jungle walk with your lamp already on. A helmet and headlamp are included for each person, and wearing them is mandatory.",
    },
  ],
  "tour-golondrinas": [
    {
      q: "Is it better to go at sunrise or at sunset?",
      a: "Both are worth it, and you choose when you book. At sunrise you watch the birds spiral out of the sinkhole (they come out around 5:45 AM): we pick you up at 4:00 AM and you're back between 11:00 AM and 12:00 PM. At sunset you watch them come back and circle down into the mouth of the sinkhole: we pick you up between 3:00 and 4:00 PM and you're back between 8:30 and 9:00 PM.",
    },
    {
      q: "What happens if it's cloudy or raining?",
      a: "If it's cloudy, very cold or raining, the birds don't come out and the tour doesn't run that day. For the same reason, times can shift a little depending on when the birds are coming out: we check with the locals before picking you up. If we cancel because of the weather, you choose between a full refund or a free change of date.",
    },
    {
      q: "How hard is the walk down to the sinkhole?",
      a: "There are 568 steps down to the rim, and the climb back up is hard work: you take it at your own pace, no rush. Wear comfortable, closed-toe shoes. If climbing stairs is really hard for you, tell us before you book.",
    },
    {
      q: "Can I look over the edge?",
      a: "Yes, if you'd like: you lean over the rim roped in while people from the local community hold you. The maximum weight for that is 90 kg, and it may vary depending on who's holding the rope that day, because the community runs that part.",
    },
    {
      q: "Are they really swallows?",
      a: "No. Despite the name, the birds of the sinkhole are swifts and parakeets. They live inside the abyss, fly out at sunrise and come back at sunset.",
    },
    {
      q: "Can children or pets come?",
      a: "Children yes, from 3 years old. Pets no: none of any kind are allowed, whatever their papers. Flash photography isn't allowed either.",
    },
    {
      q: "Can I book it as a private tour?",
      a: "Yes. Private, it costs $2,100 MXN for one person and $1,000 MXN for each additional person: $3,100 MXN for 2 people. The shared tour runs with a minimum of 2 people, at $900 MXN per person. Prices are for departures from Xilitla.",
    },
    {
      q: "Can you pick me up in Ciudad Valles?",
      a: "Yes, but the price and times on this page are for departures from Xilitla. From Ciudad Valles the transfer is added and departure times change: message us on WhatsApp and we'll quote it.",
    },
  ],
  "tour-amanecer-nubes": [
    {
      q: "Where is Cerro del Pilón?",
      a: "In the mountains of Xilitla. First you go up a mountain road to La Trinidad, a Nahua community about 14 km from Xilitla, in a cloud forest at nearly 2,000 metres, and from there you hike through pines and oaks to the summit of Cerro del Pilón. On a sea-of-clouds morning, what you see at sunrise is a layer of cloud covering the valleys from one end of the horizon to the other.",
    },
    {
      q: "What if there's no sea of clouds that day?",
      a: "It can happen: the sea of clouds depends on the weather. It's frequent, but nobody can guarantee it, and we don't promise it either. The climb is still timed to reach the summit before dawn, and the way down is in daylight, which is when you see the cloud forest you climbed through in the dark.",
    },
    {
      q: "How hard is the climb?",
      a: "Moderate. The hike takes 40 minutes to an hour, some 4 to 5 km of steady uphill walking, almost all of it in the dark by headlamp, on a trail through pines and oaks; the last stretch before the summit is rock. You don't need mountaineering experience, but you do need to be fit enough to walk uphill.",
    },
    {
      q: "Is it cold at the top?",
      a: "Yes, genuinely, even when Xilitla is hot. You're walking through a cloud forest at nearly 2,000 metres before dawn: bring a windproof jacket, hiking shoes with good grip and a headlamp.",
    },
    {
      q: "Is breakfast included?",
      a: "No. Back down, people from the community offer food at a separate cost, and there's a restaurant in La Trinidad. For the climb, bring water and a light snack.",
    },
  ],
  "tour-olla-de-la-luz": [
    {
      q: "What is Olla de la Luz?",
      a: "A vertical sinkhole 193 metres deep and 233 across, high in the mountains of Xilitla, ringed by cloud forest and crowned by Cerro de la Luz, the highest point in the municipality. It's so wide that another forest grew at the bottom. You'll also see it spelled Hoya de la Luz: same place.",
    },
    {
      q: "Can I visit Olla de la Luz without a guide?",
      a: "No. The only way in is with a guide from the La Trinidad community; you can't get there on your own. That's why the walk on this tour is led by a guide from the community itself.",
    },
    {
      q: "How hard is the hike?",
      a: "Moderate: 2½ to 3 hours of guided walking, some 9 to 10 km, through dense forest, open clearings and lookouts, with the same trail back and all of it at altitude. The route runs between 1,950 and 2,300 metres above sea level, so wear hiking shoes.",
    },
    {
      q: "How close to the edge can I get?",
      a: "As close as your guide says. It's a 193-metre drop with exposed edges: don't go near the rim without your guide, who shows you where to stand and where not to.",
    },
    {
      q: "Is it cold in La Trinidad?",
      a: "Yes, even when you're sweating down in Xilitla. La Trinidad sits in one of the best-preserved cloud forests in the Huasteca, cool and damp all year, with mist tangled in the pines. Bring a jacket or rain shell.",
    },
  ],

  "tour-huasteca-instagrameable": [
    {
      q: "What photos am I actually going home with?",
      a: "The frames of your day, which your guide already has mapped. Day 1: the canoe entering the canyon between hundred-metre walls, you on the rock with Tamul’s 105 metres behind you, the turquoise water from inside the canoe, and in the afternoon Edward James’s columns and arches and the staircase that leads nowhere, in the 5 PM light. Day 2: the jump into the Micos pool, the stepped drops from the bank and, at dusk, the parakeets pouring into the Huahuas Sinkhole. Day 3: the travertine terraces and the twin curtain of Minas Viejas from the walkway, El Meco between 9 and 11 AM — its hour — and the drop at El Salto.",
    },
    {
      q: "How many photos do I get, and when?",
      a: "Between 25 and 30 edited photographs, in a private folder sent to you by WhatsApp or email within 3 days of the tour. They are not the raw files: they are selected and adjusted for light and colour.",
    },
    {
      q: "Who takes the photos? Is there a separate photographer?",
      a: "Your guide takes them, with a Fujifilm X-T30 II — not a phone. There is no extra photographer: there is a guide who knows the exact spots at each place, the hour each one looks best, and where to put you. That is also why the group is 6 people max.",
    },
    {
      q: "Can I use the photos on my social media? Do you use them too?",
      a: "They are yours and you can post them anywhere, no permission needed. We may also use one or two on our own channels or website; if you’d rather we didn’t, tell us on the day and we won’t use any.",
    },
    {
      q: "Do you fly a drone?",
      a: "No. Las Pozas does not allow drones or tripods, so neither is part of this tour. Photos are taken handheld. The only tour of ours with drone video is the Rappel at Tamul Waterfall.",
    },
    {
      q: "Why doesn’t Day 1 run on Tuesdays?",
      a: "Because Day 1 enters Las Pozas on the 5:00 PM schedule, and the garden only opens that slot Wednesday through Monday. On Tuesdays it doesn’t exist, and moving the garden to the morning would make the Tamul canoe trip impossible on the same day. Days 2 and 3 run any day.",
    },
    {
      q: "Can I do all three days?",
      a: "Yes. They are three different days at the same price per person, and they can be taken back to back: Tamul and Las Pozas, Micos and the Huahuas Sinkhole, and Minas Viejas with El Meco and El Salto. Message us on WhatsApp and we’ll put the three days and their dates into a single quote.",
    },
    {
      q: "Does the guide tell me how to pose?",
      a: "He tells you where to stand, what’s behind you and where to look, and he’ll suggest framings if you want them. If you’d rather not be directed and just be photographed as you go, that works too — say so at the start of the day.",
    },
    {
      q: "What if the photos never arrive?",
      a: "Message us on WhatsApp once the third day has passed and we’ll send them. Keep your booking reference: that’s how the team finds your folder. If the deadline has gone by, tell us — don’t wait weeks — because photos are filed by departure, and the sooner you say something the faster they turn up.",
    },
    {
      q: "Can we have an English-speaking guide?",
      a: "Tick «I'd like an English-speaking guide» in the checkout — it's free. We note it on your booking and send a guide who speaks English; if we don't have a bilingual guide that day, we tell you on WhatsApp before your date.",
    },
    {
      q: "What if it rains or the river closes?",
      a: "If the river closes the way to Tamul, Day 1 is rearranged at no cost: you see the waterfall from the upper lookout and the garden stays in the plan. If rain makes the full tour impossible, we reschedule it or refund what you paid, as on every tour of ours.",
    },
  ],
};

/**
 * Las FAQ del tour en el idioma pedido.
 *
 * Si un tour tiene preguntas en español pero todavía no en inglés, devuelve
 * `[]` a propósito: es mejor una ficha inglesa con menos FAQ que una con
 * párrafos en español dentro del JSON-LD.
 */
export function getTourFaqs(tourId: string, locale: Locale): FAQ[] {
  if (locale === "es") return TOUR_FAQS[tourId] ?? [];
  return TOUR_FAQS_EN[tourId] ?? [];
}

/**
 * Los tours cuyas FAQ existen en español pero no en inglés. Vacío hoy; si
 * alguien agrega preguntas nuevas a `TOUR_FAQS` sin traducirlas, aquí es donde
 * se ven. Se usa en el test de paridad.
 */
export function faltanFaqsEn(): string[] {
  return Object.keys(TOUR_FAQS).filter(
    (id) => (TOUR_FAQS_EN[id]?.length ?? 0) !== TOUR_FAQS[id].length,
  );
}
