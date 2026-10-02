// Comprehensive Multilingual Keyword & Stem Mapping for 20 Interest Categories
export interface CategoryMeta {
  id: string;
  label: string;
  icon: string;
  color: string;
  badgeBg: string;
  badgeBorder: string;
}

export const CATEGORY_METADATA: Record<string, CategoryMeta> = {
  politics: { id: 'politics', label: 'Politics', icon: '🏛️', color: '#dc2626', badgeBg: 'rgba(239, 68, 68, 0.12)', badgeBorder: '#f87171' },
  technology: { id: 'technology', label: 'Tech & Code', icon: '💻', color: '#2563eb', badgeBg: 'rgba(59, 130, 246, 0.12)', badgeBorder: '#60a5fa' },
  education: { id: 'education', label: 'Education', icon: '🎓', color: '#7c3aed', badgeBg: 'rgba(124, 58, 237, 0.12)', badgeBorder: '#a78bfa' },
  buy_sell: { id: 'buy_sell', label: 'Buy & Sell', icon: '🛍️', color: '#059669', badgeBg: 'rgba(16, 185, 129, 0.12)', badgeBorder: '#34d399' },
  sports: { id: 'sports', label: 'Sports', icon: '🏏', color: '#ea580c', badgeBg: 'rgba(234, 88, 12, 0.12)', badgeBorder: '#fb923c' },
  entertainment: { id: 'entertainment', label: 'Entertainment', icon: '🎬', color: '#d946ef', badgeBg: 'rgba(217, 70, 239, 0.12)', badgeBorder: '#e879f9' },
  health: { id: 'health', label: 'Health & Gym', icon: '💪', color: '#16a34a', badgeBg: 'rgba(22, 163, 74, 0.12)', badgeBorder: '#4ade80' },
  food: { id: 'food', label: 'Food & Cafe', icon: '🍕', color: '#f59e0b', badgeBg: 'rgba(245, 158, 11, 0.12)', badgeBorder: '#fcd34d' },
  travel: { id: 'travel', label: 'Travel & Trips', icon: '✈️', color: '#0284c7', badgeBg: 'rgba(2, 132, 199, 0.12)', badgeBorder: '#38bdf8' },
  finance: { id: 'finance', label: 'Finance & Stock', icon: '📈', color: '#10b981', badgeBg: 'rgba(16, 185, 129, 0.12)', badgeBorder: '#6ee7b7' },
  jobs: { id: 'jobs', label: 'Jobs & Hiring', icon: '💼', color: '#4f46e5', badgeBg: 'rgba(79, 70, 229, 0.12)', badgeBorder: '#818cf8' },
  college: { id: 'college', label: 'College Life', icon: '🏫', color: '#0891b2', badgeBg: 'rgba(8, 145, 178, 0.12)', badgeBorder: '#22d3ee' },
  gaming: { id: 'gaming', label: 'Gaming', icon: '🎮', color: '#9333ea', badgeBg: 'rgba(147, 51, 234, 0.12)', badgeBorder: '#c084fc' },
  music: { id: 'music', label: 'Music', icon: '🎵', color: '#db2777', badgeBg: 'rgba(219, 39, 119, 0.12)', badgeBorder: '#f472b6' },
  art: { id: 'art', label: 'Art & Design', icon: '🎨', color: '#e11d48', badgeBg: 'rgba(225, 29, 72, 0.12)', badgeBorder: '#fb7185' },
  news: { id: 'news', label: 'News & Alerts', icon: '📰', color: '#475569', badgeBg: 'rgba(71, 85, 105, 0.12)', badgeBorder: '#94a3b8' },
  memes: { id: 'memes', label: 'Memes & Fun', icon: '😂', color: '#f97316', badgeBg: 'rgba(249, 115, 22, 0.12)', badgeBorder: '#fdba74' },
  relationships: { id: 'relationships', label: 'Relationships', icon: '❤️', color: '#e11d48', badgeBg: 'rgba(225, 29, 72, 0.12)', badgeBorder: '#fda4af' },
  startups: { id: 'startups', label: 'Startups & Biz', icon: '🚀', color: '#6366f1', badgeBg: 'rgba(99, 102, 241, 0.12)', badgeBorder: '#a5b4fc' },
  housing: { id: 'housing', label: 'Housing & PG', icon: '🏠', color: '#0d9488', badgeBg: 'rgba(13, 148, 136, 0.12)', badgeBorder: '#5eead4' },
};

// Exact and stemmed keywords for each category
export const INTEREST_KEYWORDS: Record<string, string[]> = {
  politics: [
    'politic', 'political', 'politician', 'election', 'elections', 'electoral', 'government', 'govt',
    'vote', 'voting', 'voter', 'voters', 'party', 'parties', 'parliament', 'democracy',
    'democratic', 'minister', 'ministry', 'cabinet', 'assembly', 'policy', 'policies',
    'bill', 'law', 'constitution', 'opposition', 'rally', 'campaign', 'governance',
    'leader', 'manifesto', 'coalition', 'senate', 'congress', 'mla', 'mp', 'pm', 'cm',
    'president', 'modi', 'narendra modi', 'namo', 'rahul', 'rahul gandhi', 'bjp', 'aap', 'kejriwal',
    'arvind kejriwal', 'mamata', 'mamata banerjee', 'yogi', 'yogi adityanath', 'amit shah',
    'neta', 'netaji', 'netagiri', 'sarkar', 'sarkari', 'chunav', 'chunao', 'chunavi', 'matdan',
    'rajniti', 'rajneet', 'rajneeti', 'vidhayak', 'sansad', 'mantri', 'pradhanmantri',
    'mukhyamantri', 'andolan', 'dharna', 'karyakarta', 'morcha', 'janta', 'samvidhan', 'prachar',
    'lok sabha', 'rajya sabha', 'vidhan sabha', 'sansad bhavan', 'rashtrapati', 'rajyapal',
    'governor', 'sarpanch', 'mayor', 'parshad', 'bhasan', 'bhashan', 'ghotala', 'scam', 'yojana',
    'nda', 'india alliance', 'tmc', 'dmk', 'bsp', 'cpim', 'shiv sena', 'ncp', 'rjd', 'jdu', 'brs', 'ysrcp', 'tdp'
  ],
  technology: [
    'tech', 'technology', 'technologies', 'technical', 'software', 'hardware', 'coding', 'coder', 'coders',
    'programming', 'programmer', 'programmers', 'developer', 'developers', 'development', 'dev',
    'ai', 'artificial intelligence', 'machine learning', 'ml', 'deep learning', 'chatgpt', 'openai',
    'gemini', 'claude', 'llm', 'nlp', 'app', 'apps', 'application', 'digital', 'computer', 'computers',
    'web', 'website', 'frontend', 'backend', 'fullstack', 'react', 'react native', 'javascript', 'python', 'java', 'golang',
    'typescript', 'rust', 'cpp', 'c plus plus', 'cloud', 'aws', 'azure', 'gcp',
    'devops', 'cybersecurity', 'hacker', 'hacking', 'database', 'sql', 'nosql', 'mongodb', 'postgresql',
    'api', 'rest api', 'graphql', 'server', 'servers', 'algorithm', 'algorithms', 'dsa', 'leetcode',
    'system design', 'saas', 'crypto', 'blockchain', 'web3', 'iot', 'linux', 'ubuntu', 'windows',
    'android', 'ios', 'framework', 'bug', 'debug', 'git', 'github', 'hackathon', 'techies'
  ],
  education: [
    'education', 'educational', 'study', 'studying', 'studies', 'exam', 'exams', 'examination',
    'test', 'tests', 'college', 'colleges', 'university', 'universities', 'school', 'schools',
    'learning', 'learn', 'course', 'courses', 'syllabus', 'degree', 'academic', 'academics',
    'notes', 'tuition', 'coaching', 'class', 'classes', 'lecture', 'lectures', 'teacher',
    'teachers', 'professor', 'professors', 'student', 'students', 'scholarship', 'jee', 'jee mains',
    'jee adv', 'neet', 'upsc', 'gate', 'cat', 'ielts', 'toefl', 'board exam', 'cbse', 'icse',
    'cuet', 'ncert', 'padhai', 'padhna', 'shiksha', 'pariksha', 'tayari', 'taiyari', 'dakhila',
    'admission', 'kitab', 'assignment', 'cutoff', 'percentile', 'answer key', 'pyq', 'mock test',
    'physicswallah', 'allen', 'unacademy'
  ],
  buy_sell: [
    'buy', 'buying', 'buyer', 'sell', 'selling', 'seller', 'sold', 'sale', 'sales', 'price',
    'pricing', 'deal', 'deals', 'offer', 'offers', 'shop', 'shopping', 'product', 'products',
    'order', 'orders', 'market', 'marketplace', 'discount', 'discounts', 'second hand', 'used',
    'resell', 'reselling', 'olx', 'cash', 'purchase', 'exchange', 'cost', 'bargain', 'warranty',
    'bill', 'invoice', 'kharidna', 'bechna', 'bikau', 'bhav', 'daam', 'kiraya', 'rate', 'sasta',
    'mehenga', 'available for sale', 'selling my', 'dm for price', 'brand new', 'urgent sell'
  ],
  sports: [
    'sports', 'sport', 'cricket', 'cricketer', 'cricketers', 'football', 'soccer', 'ipl',
    'match', 'matches', 'player', 'players', 'team', 'teams', 'score', 'scores', 'game', 'games',
    'fitness', 'athlete', 'athletes', 'badminton', 'tennis', 'basketball', 'kabaddi', 'olympics',
    'world cup', 'trophy', 'tournament', 'tournaments', 'stadium', 'wicket', 'wickets', 'goal',
    'goals', 'sixer', 'batsman', 'bowler', 'fifa', 'virat', 'virat kohli', 'dhoni', 'ms dhoni',
    'rohit', 'rohit sharma', 'messi', 'ronaldo', 'bcci', 'champions league', 'real madrid', 'man city',
    'khel', 'khiladi', 'dangal', 'kushti', 'chauka', 'chhakka', 'over', 'runs'
  ],
  entertainment: [
    'movie', 'movies', 'film', 'films', 'cinema', 'bollywood', 'hollywood', 'tollywood',
    'series', 'web series', 'show', 'shows', 'drama', 'actor', 'actors', 'actress', 'actresses',
    'acting', 'song', 'songs', 'netflix', 'amazon prime', 'hotstar', 'ott', 'trailer', 'teaser',
    'theatre', 'theater', 'celebrity', 'celebrities', 'box office', 'review', 'reviews', 'imdb',
    'superstar', 'episode', 'episodes', 'filmi', 'filme', 'nautanki', 'manoranjan', 'hero', 'heroine',
    'anime', 'manga', 'pop culture'
  ],
  health: [
    'health', 'healthy', 'fitness', 'gym', 'gymming', 'workout', 'workouts', 'diet', 'dieting',
    'yoga', 'doctor', 'doctors', 'medical', 'medicine', 'medicines', 'hospital', 'hospitals',
    'exercise', 'exercises', 'wellness', 'mental health', 'nutrition', 'protein', 'weight loss',
    'weight gain', 'muscle', 'muscles', 'clinic', 'patient', 'treatment', 'therapy', 'disease',
    'cure', 'immunity', 'vitamins', 'calorie', 'calories', 'cardio', 'sehat', 'swasthya', 'bimari',
    'ilaaj', 'dawa', 'dawakhana', 'kasrat', 'tandrust', 'dard', 'creatine', 'bulk', 'cut', 'fat loss'
  ],
  food: [
    'food', 'foodie', 'foodies', 'restaurant', 'restaurants', 'recipe', 'recipes', 'cooking',
    'cook', 'cafe', 'cafes', 'cafeteria', 'eat', 'eating', 'dining', 'dish', 'dishes', 'biryani',
    'pizza', 'burger', 'burgers', 'street food', 'snack', 'snacks', 'breakfast', 'lunch',
    'dinner', 'tea', 'chai', 'coffee', 'zomato', 'swiggy', 'dessert', 'desserts', 'sweet',
    'sweets', 'bakery', 'taste', 'tasty', 'delicious', 'yummy', 'hungry', 'menu', 'beverage',
    'khana', 'khana peena', 'swad', 'rasoi', 'dhaba', 'nashta', 'bhukh', 'samosa', 'pani puri',
    'mithai', 'momos', 'maggi', 'shawarma', 'midnight cravings'
  ],
  travel: [
    'travel', 'traveling', 'travelling', 'traveler', 'travelers', 'trip', 'trips', 'tour', 'tours',
    'tourist', 'tourists', 'tourism', 'destination', 'destinations', 'flight', 'flights', 'hotel',
    'hotels', 'resort', 'resorts', 'explore', 'exploring', 'vacation', 'vacations', 'holiday',
    'holidays', 'trek', 'trekking', 'mountains', 'beach', 'beaches', 'roadtrip', 'itinerary',
    'wanderlust', 'journey', 'ticket', 'tickets', 'train', 'irctc', 'tatkal', 'yatra', 'ghoomna',
    'safar', 'pahad', 'pahar', 'samundar', 'chhutti', 'chuttiyan', 'goa', 'manali', 'ladakh', 'backpacking'
  ],
  finance: [
    'finance', 'financial', 'money', 'stock', 'stocks', 'market', 'invest', 'investing',
    'investment', 'investments', 'mutual fund', 'mutual funds', 'sip', 'trading', 'trader',
    'traders', 'share market', 'nifty', 'sensex', 'bank', 'banking', 'crypto', 'bitcoin',
    'wealth', 'savings', 'tax', 'taxes', 'income', 'budget', 'loan', 'loans', 'emi', 'fd',
    'interest rate', 'portfolio', 'dividend', 'profit', 'loss', 'inflation', 'paisa', 'kamai',
    'bachat', 'kharcha', 'karza', 'munafa', 'nuksan', 'dhan', 'zerodha', 'groww', 'bull', 'bear', 'itr'
  ],
  jobs: [
    'job', 'jobs', 'career', 'careers', 'hiring', 'hire', 'intern', 'interns', 'internship',
    'internships', 'resume', 'cv', 'interview', 'interviews', 'salary', 'salaries', 'ctc',
    'lpa', 'work', 'working', 'placement', 'placements', 'recruit', 'recruitment', 'recruiter',
    'vacancy', 'vacancies', 'opening', 'openings', 'linkedin', 'referral', 'referrals', 'remote work',
    'wfh', 'fresher', 'freshers', 'experience', 'notice period', 'hr', 'offer letter', 'naukri',
    'rozgar', 'berozgar', 'berozgari', 'tankha', 'vetan', 'appraisal', 'switch', 'layoff', 'tcs', 'infosys', 'wipro'
  ],
  college: [
    'college', 'colleges', 'campus', 'campuses', 'university', 'hostel', 'hostel life', 'semester',
    'sem', 'attendance', 'assignment', 'assignments', 'lecture', 'lectures', 'student', 'students',
    'btech', 'mba', 'bca', 'mca', 'bba', 'bsc', 'bcom', 'fresher', 'freshers', 'senior', 'seniors',
    'junior', 'juniors', 'canteen', 'cgpa', 'gpa', 'backlog', 'backlogs', 'fest', 'professor',
    'faculty', 'bunk', 'mass bunk', 'jugaad', 'viva', 'dept', 'department', 'proxy', 'mess food'
  ],
  gaming: [
    'gaming', 'game', 'games', 'gamer', 'gamers', 'valorant', 'pubg', 'bgmi', 'free fire',
    'cod', 'call of duty', 'esports', 'console', 'playstation', 'ps4', 'ps5', 'xbox', 'pc gaming',
    'minecraft', 'steam', 'gta', 'gta 5', 'fortnite', 'gameplay', 'streamer', 'streamers',
    'discord', 'fps', 'rpg', 'multiplayer', 'rank push', 'noob', 'pro gamer', 'clutch', 'headshot',
    'ace', 'conqueror', 'radiant', 'sensitivity', 'kd ratio'
  ],
  music: [
    'music', 'musical', 'song', 'songs', 'album', 'albums', 'artist', 'artists', 'concert',
    'concerts', 'playlist', 'playlists', 'rap', 'rapper', 'rappers', 'hip hop', 'singer',
    'singers', 'spotify', 'guitar', 'piano', 'drums', 'track', 'tracks', 'audio', 'beats',
    'melody', 'band', 'lyrics', 'dj', 'live music', 'arijit', 'arijit singh', 'diljit', 'sidhu moosewala',
    'karan aujla', 'prateek kuhad', 'ap dhillon', 'gaana', 'geet', 'dhun', 'sur', 'taal', 'sangeet'
  ],
  art: [
    'art', 'artist', 'artists', 'artsy', 'design', 'designer', 'designers', 'drawing',
    'painting', 'paint', 'sketch', 'sketching', 'creative', 'creativity', 'graphic', 'graphics',
    'illustration', 'illustrator', 'ui', 'ux', 'ui ux', 'figma', 'canva', 'animation', 'craft',
    'crafts', 'diy', 'canvas', 'aesthetic', 'doodle', 'calligraphy', 'digital art', 'photography',
    'photo', 'photos', 'kala', 'kalakar', 'chitra', 'chitrakala', 'rangoli', 'portrait'
  ],
  news: [
    'news', 'breaking', 'breaking news', 'update', 'updates', 'report', 'reporting', 'headline',
    'headlines', 'local news', 'incident', 'event', 'events', 'announcement', 'announcements',
    'alert', 'alerts', 'bulletin', 'coverage', 'press', 'journalism', 'daily news', 'latest update',
    'samachar', 'khabar', 'taaza khabar', 'suchna', 'ghatna', 'halchal', 'curfew', 'traffic alert', 'official notice'
  ],
  memes: [
    'meme', 'memes', 'funny', 'lol', 'lmao', 'rofl', 'joke', 'jokes', 'humor', 'comedy',
    'comedian', 'comedians', 'standup', 'viral', 'laugh', 'laughing', 'laughter', 'troll',
    'trolls', 'sarcasm', 'sarcastic', 'dank', 'relatable', 'hilarious', 'hasna', 'hasi',
    'mazaak', 'mazak', 'chutkula', 'chutkule', 'bakchodi', 'masti', 'haso', 'shitpost', 'meme template'
  ],
  relationships: [
    'relationship', 'relationships', 'dating', 'date', 'love', 'partner', 'partners', 'marriage',
    'wedding', 'shaadi', 'crush', 'breakup', 'breakups', 'couple', 'couples', 'proposal',
    'heart', 'heartbreak', 'romance', 'romantic', 'girlfriend', 'boyfriend', 'gf', 'bf',
    'husband', 'wife', 'ex', 'tinder', 'bumble', 'single', 'commitment', 'trust', 'feelings',
    'pyaar', 'ishq', 'mohabbat', 'dil', 'premi', 'rishta', 'rishte', 'sagayi', 'dosti', 'dhokha',
    'situationship', 'red flag', 'green flag', 'long distance'
  ],
  startups: [
    'startup', 'startups', 'entrepreneur', 'entrepreneurs', 'entrepreneurship', 'founder',
    'founders', 'co-founder', 'business', 'pitch', 'pitching', 'pitch deck', 'funding',
    'fundraise', 'fundraising', 'investor', 'investors', 'angel investor', 'vc', 'venture capital',
    'revenue', 'saas', 'b2b', 'b2c', 'mvp', 'product market fit', 'pmf', 'scale', 'scaling',
    'growth', 'unicorn', 'valuation', 'bootstrapped', 'equity', 'shark tank', 'vyapar', 'dhandha',
    'arr', 'mrr', 'seed round', 'incubator'
  ],
  housing: [
    'housing', 'house', 'home', 'pg', 'paying guest', 'room', 'rooms', 'flat', 'flats',
    'rent', 'rental', 'renting', 'apartment', 'apartments', 'hostel', 'roommate', 'roommates',
    'flatmate', 'flatmates', 'landlord', 'owner', 'lease', 'tenant', 'tenants', 'broker',
    '1bhk', '2bhk', '3bhk', '1 rk', 'rk', 'furnish', 'furnished', 'unfurnished', 'deposit',
    'accommodation', 'coliving', 'society', 'makaan', 'ghar', 'kamra', 'kirayedaar', 'kiraya',
    'without broker', 'flatmate needed'
  ],
};

/**
 * Normalizes text for robust keyword matching
 */
function normalizeText(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/[^\w\s#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Safely checks if a keyword or stem matches normalized text or tags list.
 * Completely regex-free to prevent any invalid quantifier/regex exceptions.
 */
function matchKeyword(kw: string, normText: string, wordsSet: Set<string>, normTags: string[]): boolean {
  const cleanKw = normalizeText(kw);
  if (!cleanKw) return false;

  // 1. Check tags (exact match)
  for (const tag of normTags) {
    if (tag === cleanKw) {
      return true;
    }
  }

  // 2. Multi-word phrase (e.g. "rahul gandhi", "free fire", "share market", "paying guest")
  if (cleanKw.includes(' ')) {
    return normText.includes(cleanKw);
  }

  // 3. Exact word match via wordsSet (O(1) lookup)
  if (wordsSet.has(cleanKw)) {
    return true;
  }

  // 4. For specific root stems >= 5 chars (e.g. "politi" -> "politics", "political"; "educat" -> "education", "educational")
  if (cleanKw.length >= 5) {
    for (const word of wordsSet) {
      if (word.length >= cleanKw.length && word.startsWith(cleanKw)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Detects all categories a piece of content belongs to across all 20 categories.
 */
export function detectAllCategories(
  text: string,
  tags: string[] = []
): { category: string; score: number; meta: CategoryMeta }[] {
  const normText = normalizeText(text);
  const wordsArray = normText.split(' ').filter(Boolean);
  const wordsSet = new Set<string>(wordsArray);
  const normTags = (tags || []).map(t => normalizeText(t));

  const results: { category: string; score: number; meta: CategoryMeta }[] = [];

  for (const [catId, keywords] of Object.entries(INTEREST_KEYWORDS)) {
    let hits = 0;
    for (const kw of keywords) {
      if (matchKeyword(kw, normText, wordsSet, normTags)) {
        hits += 1;
      }
    }

    if (hits > 0) {
      results.push({
        category: catId,
        score: hits * 10,
        meta: CATEGORY_METADATA[catId] || {
          id: catId,
          label: catId.toUpperCase(),
          icon: '📌',
          color: '#3b82f6',
          badgeBg: 'rgba(59, 130, 246, 0.12)',
          badgeBorder: '#60a5fa',
        },
      });
    }
  }

  return results.sort((a, b) => b.score - a.score);
}

/**
 * Calculates matching score and matched interest categories for a given content against user's interests.
 */
export function calculateInterestMatch(
  text: string,
  tags: string[] = [],
  userInterests: string[] = []
): { score: number; isMatched: boolean; matchedInterests: string[]; topMeta?: CategoryMeta } {
  if (!userInterests || userInterests.length === 0) {
    return { score: 0, isMatched: false, matchedInterests: [] };
  }

  const normText = normalizeText(text);
  const wordsArray = normText.split(' ').filter(Boolean);
  const wordsSet = new Set<string>(wordsArray);
  const normTags = (tags || []).map(t => normalizeText(t));

  let totalScore = 0;
  const matchedInterests: string[] = [];

  for (const interest of userInterests) {
    const keywords = INTEREST_KEYWORDS[interest] || [interest];
    let interestHits = 0;

    for (const kw of keywords) {
      if (matchKeyword(kw, normText, wordsSet, normTags)) {
        interestHits += 1;
      }
    }

    if (interestHits > 0) {
      matchedInterests.push(interest);
      // Give 20 base points per matched interest + 3 points per extra hit
      totalScore += 20 + (interestHits - 1) * 3;
    }
  }

  const topInterest = matchedInterests[0];
  const topMeta = topInterest ? CATEGORY_METADATA[topInterest] : undefined;

  return {
    score: totalScore,
    isMatched: totalScore > 0,
    matchedInterests,
    topMeta,
  };
}

/**
 * Partitions and sorts a list of posts according to user interests:
 * ALL matching posts are placed at the TOP (sorted by relevance and then newest date),
 * followed by ALL OTHER posts (sorted by newest date).
 * No posts are removed or hidden!
 */
export function prioritizePostsByInterests<T extends { content?: string; createdAt?: string }>(
  posts: T[],
  userInterests: string[] = []
): T[] {
  if (!Array.isArray(posts) || posts.length === 0) return [];
  if (!userInterests || userInterests.length === 0) {
    // Default sorting: Newest first
    return [...posts].sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeB - timeA;
    });
  }

  const matched: { item: T; score: number; time: number }[] = [];
  const others: { item: T; time: number }[] = [];

  for (const post of posts) {
    const time = post.createdAt ? new Date(post.createdAt).getTime() : 0;
    const { score, isMatched } = calculateInterestMatch(post.content || '', [], userInterests);

    if (isMatched) {
      matched.push({ item: post, score, time });
    } else {
      others.push({ item: post, time });
    }
  }

  // Sort matched posts: Higher match score first; tie-break with newest time
  matched.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.time - a.time;
  });

  // Sort others: Newest time first
  others.sort((a, b) => b.time - a.time);

  // Return all matched items on top, then all other items
  return [...matched.map(m => m.item), ...others.map(o => o.item)];
}

/**
 * Partitions and sorts community groups according to user interests.
 * Matching groups come first, then other groups come after.
 */
export function prioritizeGroupsByInterests<T extends { name?: string; rules?: string; tags?: string[]; members?: any[] }>(
  groups: T[],
  userInterests: string[] = []
): T[] {
  if (!Array.isArray(groups) || groups.length === 0) return [];
  if (!userInterests || userInterests.length === 0) {
    return [...groups].sort((a, b) => (b.members?.length || 0) - (a.members?.length || 0));
  }

  const matched: { item: T; score: number; memberCount: number }[] = [];
  const others: { item: T; memberCount: number }[] = [];

  for (const group of groups) {
    const text = `${group.name || ''} ${group.rules || ''}`;
    const tags = group.tags || [];
    const memberCount = group.members?.length || 0;
    const { score, isMatched } = calculateInterestMatch(text, tags, userInterests);

    if (isMatched) {
      matched.push({ item: group, score, memberCount });
    } else {
      others.push({ item: group, memberCount });
    }
  }

  // Sort matched groups by relevance score first, then member count
  matched.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.memberCount - a.memberCount;
  });

  // Sort other groups by member count
  others.sort((a, b) => b.memberCount - a.memberCount);

  return [...matched.map(m => m.item), ...others.map(o => o.item)];
}
