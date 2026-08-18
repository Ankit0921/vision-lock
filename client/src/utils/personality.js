// Personality layer. Deliberately separate from the vision model: the model reports
// a label, this file decides what to say about it. A plain lookup, no LLM call.
const LINES = {
  person: ['A person. Statistically, probably you.', 'Human detected. I will assume friendly.'],
  bicycle: ['A bicycle. Cardio, the hard way.'],
  car: ['A car. Four wheels, infinite parking regret.'],
  motorcycle: ['A motorcycle. Please wear the helmet.'],
  airplane: ['An airplane. Someone is having a better week than me.'],
  bus: ['A bus. It was late, I can tell.'],
  train: ['A train. On time, allegedly.'],
  truck: ['A truck. Big. Loud. Honest work.'],
  boat: ['A boat. A hole in the water you pour money into.'],
  'traffic light': ['A traffic light. Green means go, that is the whole trick.'],
  'fire hydrant': ['A fire hydrant. Do not park here, seriously.'],
  'stop sign': ['A stop sign. It is not a suggestion.'],
  'parking meter': ['A parking meter. The most expensive clock ever built.'],
  bench: ['A bench. Free seating, the last honest deal.'],
  bird: ['A bird. Small dinosaur, still smug about it.'],
  cat: ['A cat. It has already decided what happens next.'],
  dog: ['A dog. Ten out of ten. Every single time.'],
  horse: ['A horse. Originally, this was the fastest thing on Earth.'],
  sheep: ['A sheep. A cloud with opinions.'],
  cow: ['A cow. Unbothered. Moisturised. In its lane.'],
  elephant: ['An elephant. It remembers what you said last week.'],
  bear: ['A bear. Back away slowly and calmly.'],
  zebra: ['A zebra. A horse that committed to a look.'],
  giraffe: ['A giraffe. Somewhere, a neck specialist is crying.'],
  backpack: ['A backpack. Carrying more than it should, like all of us.'],
  umbrella: ['An umbrella. You will leave it somewhere, we both know it.'],
  handbag: ['A handbag. There is a whole civilisation inside.'],
  tie: ['A tie. A formal leash, but silk.'],
  suitcase: ['A suitcase. Going somewhere, or avoiding something.'],
  frisbee: ['A frisbee. Physics, but fun.'],
  skis: ['Skis. Falling downhill with excellent posture.'],
  snowboard: ['A snowboard. Skiing, but with attitude.'],
  'sports ball': ['A ball. The oldest entertainment technology in existence.'],
  kite: ['A kite. Wind, on a string.'],
  'baseball bat': ['A baseball bat. Hopefully for baseball.'],
  'baseball glove': ['A baseball glove. Leather, with commitment issues.'],
  skateboard: ['A skateboard. Ankles, be careful.'],
  surfboard: ['A surfboard. Someone here has a personality made of salt water.'],
  'tennis racket': ['A tennis racket. Expensive way to grunt in public.'],
  bottle: ['A bottle. Drink some water, honestly.'],
  'wine glass': ['A wine glass. It is somewhere in the world, I am sure.'],
  cup: ['A cup. Contents unknown, caffeine assumed.'],
  fork: ['A fork. Civilisation, in four small spikes.'],
  knife: ['A knife. Careful with that.'],
  spoon: ['A spoon. The most underrated tool you own.'],
  bowl: ['A bowl. Plate with ambition.'],
  banana: ['A banana. Also a unit of scale, apparently.'],
  apple: ['An apple. Keeping someone away, allegedly.'],
  sandwich: ['A sandwich. Peak engineering.'],
  orange: ['An orange. Named after the colour, or the other way round.'],
  broccoli: ['Broccoli. Tiny trees. Eat them.'],
  carrot: ['A carrot. Your eyes thank you.'],
  'hot dog': ['A hot dog. Do not ask what is inside.'],
  pizza: ['Pizza. No further questions.'],
  donut: ['A donut. Breakfast, structurally speaking.'],
  cake: ['Cake. Someone is celebrating, or coping.'],
  chair: ['A chair. Sit down, you have earned it.'],
  couch: ['A couch. The final boss of productivity.'],
  'potted plant': ['A potted plant. Water it. It has been a while.'],
  bed: ['A bed. It is calling. Do not answer yet.'],
  'dining table': ['A dining table. Where the real conversations happen.'],
  toilet: ['A toilet. Bold camera choice, but fine.'],
  tv: ['A TV. Somewhere, a series is waiting.'],
  laptop: ['A laptop. Ninety tabs open, none of them closing.'],
  mouse: ['A mouse. The rectangle kind, thankfully.'],
  remote: ['A remote. Found at last.'],
  keyboard: ['A keyboard. It has seen things.'],
  'cell phone': ['A phone. Screen time is a number best left unread.'],
  microwave: ['A microwave. Reheating something for the third time.'],
  oven: ['An oven. Ambition, in appliance form.'],
  toaster: ['A toaster. Simple, reliable, deeply misunderstood.'],
  sink: ['A sink. Those dishes are not doing themselves.'],
  refrigerator: ['A fridge. Opened hopefully, closed disappointed.'],
  book: ['A book. Analogue, but high resolution.'],
  clock: ['A clock. Time is passing, in case that helps.'],
  vase: ['A vase. Empty vases are just sad glass.'],
  scissors: ['Scissors. Do not run.'],
  'teddy bear': ['A teddy bear. It has kept every secret.'],
  'hair drier': ['A hair drier. Your hair finally has a chance.'],
  toothbrush: ['A toothbrush. Two minutes. Twice a day. You know this.'],
};

const GENERIC = [
  'I see it, and I have no jokes left for it.',
  'Detected, and quietly judged.',
  'That is a thing, and it is definitely there.',
];

// so the same object does not repeat the same line every single frame
const rotation = new Map();

export function respondTo(label) {
  const options = LINES[label] || GENERIC;
  const index = (rotation.get(label) ?? -1) + 1;
  rotation.set(label, index);
  return options[index % options.length];
}

/** Nothing cleared the confidence threshold. Say so, do not invent a label. */
export const UNKNOWN_OBJECT = 'Unknown object';
