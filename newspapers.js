// টিভি ও পত্রিকা — pick a TV channel, newspaper or news portal from a list and open it.
// To add or change a paper, edit the lists below: [name shown, website address].

export const TV_CHANNELS = [
  { group: "সরকারি", items: [
    ["বিটিভি (বাংলাদেশ টেলিভিশন)", "https://www.btv.gov.bd"]
  ]},
  { group: "সংবাদভিত্তিক", items: [
    ["সময় টিভি", "https://www.somoynews.tv"],
    ["যমুনা টিভি", "https://jamuna.tv"],
    ["একাত্তর টিভি", "https://ekattor.tv"],
    ["চ্যানেল ২৪", "https://www.channel24bd.tv"],
    ["ইনডিপেনডেন্ট টিভি", "https://www.itvbd.com"],
    ["এটিএন নিউজ", "https://www.atnnewstv.com"],
    ["ডিবিসি নিউজ", "https://dbcnews.tv"],
    ["নিউজ২৪", "https://www.news24bd.tv"],
    ["এখন টিভি", "https://www.ekhon.tv"]
  ]},
  { group: "বিনোদন ও সাধারণ", items: [
    ["এটিএন বাংলা", "https://www.atnbangla.tv"],
    ["চ্যানেল আই", "https://www.channelionline.com"],
    ["একুশে টিভি", "https://www.ekushey-tv.com"],
    ["এনটিভি", "https://www.ntvbd.com"],
    ["আরটিভি", "https://www.rtvonline.com"],
    ["বৈশাখী টিভি", "https://www.boishakhitv.com"],
    ["বাংলাভিশন", "https://www.banglavision.tv"],
    ["দেশ টিভি", "https://www.desh.tv"],
    ["মাছরাঙা টিভি", "https://www.maasranga.tv"],
    ["মাই টিভি", "https://www.mytvbd.tv"],
    ["মোহনা টিভি", "https://www.mohona.tv"],
    ["এশিয়ান টিভি", "https://www.asiantvonline.com"],
    ["এসএ টিভি", "https://www.satv.tv"],
    ["দীপ্ত টিভি", "https://www.deeptotv.com"],
    ["বাংলা টিভি", "https://www.banglatv.tv"]
  ]},
  { group: "খেলা ও সিনেমা", items: [
    ["টি স্পোর্টস", "https://www.tsports.com"],
    ["বিজয় টিভি", "https://bijoy.tv"]
  ]}
];

export const PRINT_PAPERS = [
  { group: "বাংলা দৈনিক", items: [
    ["প্রথম আলো", "https://www.prothomalo.com"],
    ["যুগান্তর", "https://www.jugantor.com"],
    ["কালের কণ্ঠ", "https://www.kalerkantho.com"],
    ["ইত্তেফাক", "https://www.ittefaq.com.bd"],
    ["সমকাল", "https://samakal.com"],
    ["বাংলাদেশ প্রতিদিন", "https://www.bd-pratidin.com"],
    ["নয়া দিগন্ত", "https://www.dailynayadiganta.com"],
    ["মানবজমিন", "https://mzamin.com"],
    ["আমার দেশ", "https://www.dailyamardesh.com"],
    ["ইনকিলাব", "https://dailyinqilab.com"],
    ["জনকণ্ঠ", "https://www.dailyjanakantha.com"],
    ["ভোরের কাগজ", "https://www.bhorerkagoj.com"],
    ["আমাদের সময়", "https://www.dainikamadershomoy.com"],
    ["দেশ রূপান্তর", "https://www.deshrupantor.com"],
    ["কালবেলা", "https://www.kalbela.com"],
    ["আজকের পত্রিকা", "https://www.ajkerpatrika.com"],
    ["সংবাদ", "https://sangbad.net.bd"],
    ["যায়যায়দিন", "https://www.jaijaidinbd.com"],
    ["মানবকণ্ঠ", "https://www.manobkantha.com.bd"],
    ["আলোকিত বাংলাদেশ", "https://www.alokitobangladesh.com"],
    ["দৈনিক বাংলা", "https://www.dainikbangla.com.bd"],
    ["প্রতিদিনের বাংলাদেশ", "https://www.protidinerbangladesh.com"],
    ["খবরের কাগজ", "https://www.khaborerkagoj.com"],
    ["সংগ্রাম", "https://dailysangram.com"],
    ["বণিক বার্তা", "https://bonikbarta.com"],
    ["শেয়ার বিজ", "https://sharebiz.net"],
    ["আজকালের খবর", "https://www.ajkalerkhobor.net"],
    ["দৈনিক আজাদী (চট্টগ্রাম)", "https://dainikazadi.net"],
    ["দৈনিক পূর্বকোণ (চট্টগ্রাম)", "https://www.dainikpurbokone.net"],
    ["দৈনিক জন্মভূমি (খুলনা)", "https://www.dailyjanmabhumi.com"]
  ]},
  { group: "ইংরেজি দৈনিক", items: [
    ["The Daily Star", "https://www.thedailystar.net"],
    ["Dhaka Tribune", "https://www.dhakatribune.com"],
    ["The Business Standard", "https://www.tbsnews.net"],
    ["New Age", "https://www.newagebd.net"],
    ["The Financial Express", "https://thefinancialexpress.com.bd"],
    ["Daily Sun", "https://www.daily-sun.com"],
    ["The Daily Observer", "https://www.observerbd.com"],
    ["The Independent", "https://www.theindependentbd.com"],
    ["The New Nation", "https://thedailynewnation.com"],
    ["The Business Post", "https://businesspostbd.com"],
    ["Daily Industry", "https://dailyindustry.news"]
  ]}
];

export const ONLINE_PORTALS = [
  { group: "অনলাইন নিউজ পোর্টাল", items: [
    ["বিডিনিউজ২৪", "https://bangla.bdnews24.com"],
    ["বাংলানিউজ২৪", "https://www.banglanews24.com"],
    ["জাগো নিউজ ২৪", "https://www.jagonews24.com"],
    ["বাংলা ট্রিবিউন", "https://www.banglatribune.com"],
    ["ঢাকা পোস্ট", "https://www.dhakapost.com"],
    ["রাইজিংবিডি", "https://www.risingbd.com"],
    ["ঢাকা টাইমস", "https://www.dhakatimes24.com"],
    ["সারাবাংলা", "https://sarabangla.net"],
    ["বার্তা২৪", "https://barta24.com"],
    ["নিউজবাংলা২৪", "https://www.newsbangla24.com"],
    ["ঢাকা মেইল", "https://dhakamail.com"],
    ["বিডি২৪লাইভ", "https://www.bd24live.com"],
    ["ডেইলি বাংলাদেশ", "https://www.daily-bangladesh.com"],
    ["পরিবর্তন", "https://www.poriborton.com"],
    ["বাংলাদেশ জার্নাল", "https://www.bd-journal.com"],
    ["ঢাকা প্রকাশ", "https://www.dhakaprokash24.com"],
    ["বাসস (জাতীয় বার্তা সংস্থা)", "https://www.bssnews.net/bangla"],
    ["ইউএনবি", "https://unb.com.bd/bangla"],
    ["বিবিসি বাংলা", "https://www.bbc.com/bengali"],
    ["ডয়চে ভেলে বাংলা", "https://www.dw.com/bn"]
  ]}
];

const KEY = "mlp_paper_";

function fill(select, groups) {
  groups.forEach(g => {
    const og = document.createElement("optgroup");
    og.label = g.group;
    g.items.forEach(([name, url]) => {
      const o = document.createElement("option");
      o.value = url; o.textContent = name;
      og.append(o);
    });
    select.append(og);
  });
}

function setup(selectId, btnId, groups, key) {
  const select = document.getElementById(selectId);
  const btn = document.getElementById(btnId);
  if (!select || !btn || select.dataset.ready) return;
  select.dataset.ready = "1";
  fill(select, groups);
  try { const saved = localStorage.getItem(KEY + key); if (saved && [...select.options].some(o => o.value === saved)) select.value = saved; } catch {}
  const sync = () => { btn.disabled = !select.value; };
  select.addEventListener("change", () => { sync(); try { localStorage.setItem(KEY + key, select.value); } catch {} });
  btn.addEventListener("click", () => {
    if (!/^https:\/\//.test(select.value)) return;
    window.open(select.value, "_blank", "noopener,noreferrer");
  });
  sync();
}

export function renderNewspapers() {
  setup("tvSelect", "tvBtn", TV_CHANNELS, "tv");
  setup("printPaperSelect", "printPaperBtn", PRINT_PAPERS, "print");
  setup("onlinePaperSelect", "onlinePaperBtn", ONLINE_PORTALS, "online");
}
