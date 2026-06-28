import fetch from 'node-fetch';

// Rich mock dataset — demonstrates all 4 clusters clearly
const MOCK_ARTICLES = [
  // Optimists (positive, mainstream)
  { title: 'Solar Power Breaks Efficiency Record in Global Study', description: 'Researchers achieved a 47% solar cell efficiency breakthrough, promising dramatically cheaper clean energy within 5 years. Industry leaders call it the biggest leap in renewable energy this decade.', source: 'Nature Energy', url: '#' },
  { title: 'EV Adoption Surges 300% Year-Over-Year as Prices Drop', description: 'Electric vehicle sales hit historic records globally as battery costs plummet. Analysts predict EVs will dominate new car sales by 2027, marking a decisive turning point.', source: 'Bloomberg', url: '#' },
  { title: 'Ocean Plastic-Eating Robots Successfully Deployed Across Pacific', description: 'A fleet of autonomous cleanup vessels has removed over 100 tons of ocean plastic in its first month. Innovators say this is a scalable solution that can clean the Great Pacific Garbage Patch by 2030.', source: 'TechCrunch', url: '#' },
  { title: 'Global Renewable Energy Investment Hits All-Time High of $1.8 Trillion', description: 'Clean energy investments outpaced fossil fuels for the first time in recorded history. Economists call it an irreversible structural shift toward a sustainable economy.', source: 'Financial Times', url: '#' },
  { title: 'AI Discovers Carbon Capture Material 10x More Effective Than Existing Tech', description: 'Using machine learning to screen millions of molecular candidates, scientists found a material that captures CO2 at a fraction of the cost, opening the door to industrial-scale carbon removal.', source: 'MIT Technology Review', url: '#' },
  { title: 'Youth Climate Activists Win Landmark Legal Victories Across Three Continents', description: 'Courts in the EU, US, and South Africa ruled in favor of young plaintiffs demanding governments enforce climate pledges, setting global legal precedents for climate accountability.', source: 'The Guardian', url: '#' },
  { title: 'Green Hydrogen Economy Creates 2 Million Jobs Globally in 12 Months', description: 'The green hydrogen sector is booming, creating high-paying jobs in regions that previously relied on coal. Governments are calling it a "just transition" success story.', source: 'Reuters', url: '#' },
  { title: 'First Carbon-Neutral City Announced in Scandinavia', description: 'Oslo becomes the world\'s first city to achieve net-zero carbon emissions while growing its economy by 8%, disproving the myth that climate action and growth are incompatible.', source: 'BBC', url: '#' },

  // Pessimists (negative, mainstream)
  { title: 'IPCC Report: Current Pledges Will Lead to 2.7°C Warming, Not 1.5°C', description: 'The UN\'s latest climate science report finds the world is drastically off-track. Scientists warn the "window for safe action is closing faster than previously projected."', source: 'The New York Times', url: '#' },
  { title: 'Arctic Ice at Lowest Recorded Level in 10,000 Years, Scientists Warn', description: 'Satellite data shows the Arctic lost more ice in the past decade than in the previous century. Researchers say the feedback loops now in motion may be irreversible without emergency global action.', source: 'Washington Post', url: '#' },
  { title: 'Mass Coral Bleaching Event Declared Across 60% of World\'s Reefs', description: 'The fourth global coral bleaching event in recorded history is now underway, threatening the marine ecosystems that 500 million people depend on for food and income.', source: 'AP News', url: '#' },
  { title: 'Climate Migration Crisis: 1 Billion Displaced by 2050, UN Projects', description: 'Rising seas, extreme heat, and water scarcity will force up to 1 billion people to move within 25 years, creating the largest migration wave in human history. Governments are unprepared.', source: 'The Guardian', url: '#' },
  { title: 'Record Wildfires Burn 50 Million Acres Across North America This Year', description: 'Fire season is now year-round in large parts of Canada and the Western US. Insurance companies are pulling out of high-risk regions, leaving residents financially stranded.', source: 'CBC', url: '#' },
  { title: 'Permafrost Collapse Releasing Methane Faster Than All Models Predicted', description: 'Siberian permafrost is melting centuries ahead of schedule, releasing ancient methane — a greenhouse gas 80x more potent than CO2. Scientists call it a "catastrophic feedback" accelerant.', source: 'Science', url: '#' },
  { title: 'Food Systems Near Breaking Point: 800M Face Hunger as Crops Fail', description: 'Climate disruption has caused simultaneous crop failures across four continents. The World Food Programme warns of a "food system collapse" that existing aid infrastructure cannot handle.', source: 'Reuters', url: '#' },

  // Academic / Research-Oriented (neutral, scientific)
  { title: 'Meta-Analysis of 5,000 Studies Quantifies Aerosol Cooling Effect Uncertainty', description: 'A landmark synthesis of global atmospheric research models clarifies the uncertainty range of aerosol-climate forcing, refining IPCC sensitivity estimates and improving decadal projections.', source: 'Journal of Climate', url: '#' },
  { title: 'Novel Framework for Social Cost of Carbon Incorporates Inequality Metrics', description: 'Economists propose integrating Rawlsian fairness principles into climate damage accounting, yielding carbon price estimates 3-4x higher than current policy benchmarks.', source: 'Nature Climate Change', url: '#' },
  { title: 'Paleoclimate Data Reveals CO2 Sensitivity Higher in Warmer Baseline States', description: 'Ice core analysis spanning 800,000 years demonstrates non-linear temperature sensitivity at higher CO2 concentrations, suggesting current equilibrium models underestimate long-term warming.', source: 'Geophysical Research Letters', url: '#' },
  { title: 'Systematic Review of Carbon Capture Technologies: Costs, Scalability, and Trade-offs', description: 'Researchers evaluate 47 distinct CDR approaches across technical readiness, land use, water requirements, and cost, providing a rigorous decision framework for policymakers.', source: 'Annual Review of Environment', url: '#' },
  { title: 'Causal Inference Methods Applied to Attribution Science Improve Confidence Intervals', description: 'Application of Bayesian structural causal models to extreme weather attribution narrows confidence intervals by 40%, enabling more precise legal and policy applications.', source: 'Nature Methods', url: '#' },
  { title: 'Integrated Assessment Models Systematically Underestimate Tipping Point Interactions', description: 'A critique of leading IAMs finds they fail to represent tipping cascade dynamics, leading to systematic underestimation of high-end risk scenarios by a factor of 2-3.', source: 'PNAS', url: '#' },
  { title: 'Global Soil Carbon Stocks Declining Faster Than Vegetation Carbon Is Growing', description: 'Dual satellite analysis reveals that soil carbon losses are outpacing forest carbon gains globally, undermining land-use mitigation accounting in most national pledges.', source: 'Global Change Biology', url: '#' },

  // Conspiracy / Fringe (negative, skeptical)
  { title: 'Is the "Climate Emergency" Just a Pretext for Global Government Control?', description: 'Critics argue that climate crisis rhetoric is being weaponized by globalist elites to impose unprecedented surveillance and control over ordinary citizens through carbon rationing and digital IDs.', source: 'r/conspiracy', url: '#' },
  { title: 'Leaked Emails Show Scientists "Adjusted" Temperature Data — No One Is Reporting This', description: 'Alleged internal emails suggest datasets were manipulated to show warming trends. Independent researchers claim the mainstream media is burying the story due to political pressure.', source: 'r/climateskeptics', url: '#' },
  { title: 'They\'re Spraying the Sky: Chemtrails, Geoengineering, and the Hidden Climate Agenda', description: 'Declassified documents prove governments have been conducting unauthorized weather modification experiments for decades, using the climate narrative as cover.', source: 'r/conspiracy', url: '#' },
  { title: 'Carbon Tax is the Great Wealth Transfer: How the Rich Get Richer Off Climate Fear', description: 'An exposé on how billionaires and hedge funds are positioned to profit massively from ESG regulations, carbon credit schemes, and clean energy subsidies — all funded by taxpayers.', source: 'r/conspiracy', url: '#' },
  { title: 'The Medieval Warm Period Was Hotter Than Today and Nobody Talks About It', description: 'Temperature records show periods in history far warmer than today without any industrial activity. Climate scientists deliberately ignore inconvenient historical data that undermines the CO2 narrative.', source: 'r/climateskeptics', url: '#' },
  { title: 'World Economic Forum\'s Climate Plans Would Reduce Living Standards for 99%', description: 'Internal WEF documents outline a plan for a "climate lockdown" modeled on COVID restrictions. Analysts say it would transfer wealth from the middle class to the ultra-rich under green branding.', source: 'r/WorldPolitics', url: '#' },
];

export async function fetchNews(query) {
  // Real API mode
  if (process.env.NEWS_API_KEY) {
    try {
      const url = `https://newsapi.org/v2/everything?qInTitle=${encodeURIComponent(query)}&language=en&sortBy=relevancy&pageSize=20&apiKey=${process.env.NEWS_API_KEY}`;
      const response = await fetch(url);
      const data = await response.json();

      if (data.status !== 'ok') throw new Error(data.message || 'NewsAPI error');

      return (data.articles || []).map((a, i) => ({
        id: `news-${i}`,
        title: a.title || 'Untitled',
        description: a.description || '',
        source: a.source?.name || 'Unknown',
        url: a.url || '#',
        publishedAt: a.publishedAt,
        type: 'news',
      }));
    } catch (err) {
      console.warn('NewsAPI failed, using mock data:', err.message);
    }
  }

  // Mock mode — strictly filter relevant articles only
  const keywords = query.toLowerCase().split(/\s+/).filter(k => k.length > 2);
  const relevant = MOCK_ARTICLES.filter(a =>
    keywords.some(k =>
      a.title.toLowerCase().includes(k) ||
      a.description.toLowerCase().includes(k)
    )
  );

  // Only return relevant results — do NOT fall back to unrelated articles
  const shuffled = [...relevant].sort(() => 0.5 - Math.random());

  return shuffled.slice(0, 20).map((a, i) => ({
    id: `mock-news-${i}`,
    title: a.title,
    description: a.description,
    source: a.source,
    url: a.url,
    publishedAt: new Date().toISOString(),
    type: 'news',
  }));
}
