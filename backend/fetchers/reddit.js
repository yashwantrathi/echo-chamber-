import fetch from 'node-fetch';

const SUBREDDITS = ['news', 'worldnews', 'science', 'conspiracy', 'politics', 'environment'];

// Mock Reddit posts
const MOCK_REDDIT = [
  { title: 'Just switched to solar — my electricity bill is literally $0 now. Worth every penny.', source: 'r/solar', description: 'I finally did it after years of research. The ROI was faster than I expected and my home is now energy independent. Highly recommend to anyone on the fence.', url: '#' },
  { title: 'Electric vehicles are genuinely incredible to drive. Never going back to gas.', source: 'r/electricvehicles', description: 'After 1 year with my EV, I\'ve saved $3,400 in fuel and maintenance. The driving experience is also objectively better. Why is anyone still buying ICE?', url: '#' },
  { title: 'I work in climate science. The data is genuinely terrifying. We are not prepared.', source: 'r/science', description: 'AMA. I study Arctic feedback loops. The methane data from the last 18 months is unlike anything we\'ve seen. We are past several tipping points already.', url: '#' },
  { title: 'My city flooded for the 4th time in 5 years. Insurance just denied my claim again.', source: 'r/news', description: 'We\'re losing our home because the "100-year flood" now happens every 14 months. Government and insurance companies have abandoned us. This is climate collapse in real time.', url: '#' },
  { title: 'The CO2 data doesn\'t add up. Here\'s what they\'re not telling you. [Thread]', source: 'r/conspiracy', description: 'Compiled 47 sources showing discrepancies in the official NOAA temperature record. The adjustments are always in one direction. This is not science, it\'s politics.', url: '#' },
  { title: 'Climate scientists refuse to debate skeptics. That\'s not how science works.', source: 'r/climateskeptics', description: 'If the "science is settled" why won\'t anyone debate openly? Because their models keep failing. The scientific establishment has become a religion.', url: '#' },
  { title: 'Longitudinal study confirms plant-based diets reduce personal carbon footprint by 73%', source: 'r/science', description: 'A 10-year cohort study demonstrates that dietary shifts are among the most impactful individual actions for climate mitigation, outpacing most lifestyle changes.', url: '#' },
  { title: 'Why I changed my mind on nuclear power after 20 years as a green activist', source: 'r/environment', description: 'The math doesn\'t lie. We cannot hit 1.5°C without nuclear. I know it\'s controversial but we need to be honest with ourselves about what\'s possible.', url: '#' },
  { title: 'WEF just published their plan for "climate lockdowns." Read it yourself.', source: 'r/conspiracy', description: 'This is the document they don\'t want you to see. Carbon rations, travel restrictions, meat bans — it\'s all there in plain language. This was never about the climate.', url: '#' },
  { title: 'How carbon credits became the biggest scam in finance history', source: 'r/WorldPolitics', description: 'Investigative thread on how "verified" carbon offsets frequently don\'t represent real emissions reductions. The entire voluntary carbon market is built on accounting fraud.', url: '#' },
];

export async function fetchReddit(query) {
  // Real API mode — search all of Reddit for the query
  try {
    const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(query)}&sort=relevance&limit=20&t=month&type=link`;

    const response = await fetch(url, {
      headers: { 'User-Agent': 'echo-chamber-ir-project/1.0' },
    });

    if (!response.ok) throw new Error(`Reddit API returned ${response.status}`);

    const data = await response.json();
    const posts = data?.data?.children || [];

    if (posts.length === 0) throw new Error('No Reddit results');

    // Filter to posts that actually mention the query keywords
    const keywords = query.toLowerCase().split(/\s+/).filter(k => k.length > 2);
    const relevant = posts.filter(p => {
      const text = `${p.data.title} ${p.data.selftext || ''}`.toLowerCase();
      return keywords.some(k => text.includes(k));
    });

    const pool = relevant.length > 0 ? relevant : posts;

    return pool.slice(0, 15).map((p, i) => ({
      id: `reddit-${i}`,
      title: p.data.title || 'Untitled',
      description: p.data.selftext?.slice(0, 300) || p.data.title,
      source: `r/${p.data.subreddit}`,
      url: `https://reddit.com${p.data.permalink}`,
      publishedAt: new Date(p.data.created_utc * 1000).toISOString(),
      score: p.data.score,
      type: 'reddit',
    }));
  } catch (err) {
    console.warn('Reddit API failed, using mock data:', err.message);
  }

  // Mock fallback — ONLY return posts relevant to the query
  const keywords = query.toLowerCase().split(/\s+/).filter(k => k.length > 2);
  const relevant = MOCK_REDDIT.filter(p =>
    keywords.some(k =>
      p.title.toLowerCase().includes(k) ||
      p.description.toLowerCase().includes(k)
    )
  );

  // Return only relevant mock posts; if none match, return empty array
  const pool = relevant.length > 0 ? relevant : [];
  const shuffled = [...pool].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, 10).map((p, i) => ({
    id: `mock-reddit-${i}`,
    title: p.title,
    description: p.description,
    source: p.source,
    url: p.url,
    publishedAt: new Date().toISOString(),
    type: 'reddit',
  }));
}
