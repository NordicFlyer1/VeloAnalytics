import React, { useState } from 'react';
import { Search, ChevronDown, ChevronRight, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ScrollableCapsules } from '../ui/ScrollableCapsules';
import { cn } from '../../lib/utils';
import { FAQItem, FAQ_DATA, FAQ_SYNONYMS } from './faqData';

const normalizeFaqText = (value: string): string =>
  value
    .toLowerCase()
    .replace(/['’™®]/g, '')
    .replace(/[-_/]+/g, ' ');

export const FAQSection: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>(FAQ_DATA[0].name);
  const [expandedItems, setExpandedItems] = useState<string[]>([]);

  const toggleItem = (question: string) => {
    setExpandedItems(prev => 
      prev.includes(question) 
        ? prev.filter(q => q !== question) 
        : [...prev, question]
    );
  };

  const normalizedQuery = normalizeFaqText(searchQuery.trim());
  const queryTokens = normalizedQuery
    ? normalizedQuery
        .split(/\s+/)
        .map(t => t.replace(/^[.,?!;:'"()]+|[.,?!;:'"()]+$/g, ''))
        .map(t => (t === '.fit' ? 'fit' : t))
        .filter(Boolean)
    : [];
  const hasActiveSearch = queryTokens.length > 0;

  const scoreFaqItem = (item: FAQItem, categoryName: string): number => {
    if (!hasActiveSearch) return 0;

    const question = normalizeFaqText(item.question);
    const categoryLower = normalizeFaqText(categoryName);
    const keywords = (item.keywords || []).map(k => normalizeFaqText(k));
    const beginner = normalizeFaqText(item.beginnerAnswer);
    const technical = normalizeFaqText(item.technicalAnswer);

    let totalScore = 0;

    for (const token of queryTokens) {
      const candidates = [token, ...(FAQ_SYNONYMS[token] || [])];
      let bestTokenScore = -1;

      for (const candidate of candidates) {
        const isExactToken = candidate === token;
        const penalty = isExactToken ? 1 : 0.65;
        const inQuestion = question.includes(candidate);
        const exactKeyword = keywords.some(k => k === candidate);
        const inKeywords = exactKeyword || keywords.some(k => k.includes(candidate));
        const inCategory = categoryLower.includes(candidate);
        const inBeginner = beginner.includes(candidate);
        const inTechnical = technical.includes(candidate);

        if (!inQuestion && !inKeywords && !inCategory && !inBeginner && !inTechnical) {
          continue;
        }

        let candidateScore = 0;
        if (inQuestion) candidateScore += 10;
        if (exactKeyword) candidateScore += 12;
        else if (inKeywords) candidateScore += 6;
        if (inCategory) candidateScore += 4;
        if (inBeginner) candidateScore += 2;
        if (inTechnical) candidateScore += 1;

        candidateScore = Math.round(candidateScore * penalty);
        if (candidateScore > bestTokenScore) {
          bestTokenScore = candidateScore;
        }
      }

      if (bestTokenScore < 0) {
        return -1;
      }

      totalScore += bestTokenScore;
    }

    if (queryTokens.length > 1) {
      const cleanedPhrase = queryTokens.join(' ');
      if (question.includes(cleanedPhrase)) totalScore += 15;
      if (keywords.some(k => k === cleanedPhrase)) totalScore += 15;
      if (beginner.includes(cleanedPhrase) || technical.includes(cleanedPhrase)) totalScore += 4;
    }

    return totalScore;
  };

  const filteredCategories = FAQ_DATA.map(category => {
    if (!hasActiveSearch) {
      return { ...category, topScore: 0 };
    }

    const scoredItems = category.items
      .map(item => ({ item, score: scoreFaqItem(item, category.name) }))
      .filter(entry => entry.score >= 0)
      .sort((a, b) => b.score - a.score);

    return {
      ...category,
      items: scoredItems.map(entry => entry.item),
      topScore: scoredItems.length > 0 ? scoredItems[0].score : -1
    };
  })
    .filter(category => category.items.length > 0)
    .sort((a, b) => (hasActiveSearch ? b.topScore - a.topScore : 0));

  const totalMatches = filteredCategories.reduce((sum, cat) => sum + cat.items.length, 0);

  return (
    <div className="space-y-6">
      {/* Search Bar */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-app-muted" />
          <input 
            type="text"
            placeholder="Try 'toolbar', 'dock', 'auto-discover', 'focus', 'briefing', or 'xc ski'..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-app-bg/50 border border-app-border rounded-2xl py-3 pl-12 pr-10 text-sm focus:outline-none focus:border-orange-500/50 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear FAQ search"
              title="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-app-muted hover:text-app-text hover:bg-app-card transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        {hasActiveSearch && totalMatches > 0 && (
          <p className="text-[10px] font-bold uppercase tracking-widest text-app-muted ml-2">
            Showing {totalMatches} matching {totalMatches === 1 ? 'topic' : 'topics'} across {filteredCategories.length} {filteredCategories.length === 1 ? 'category' : 'categories'}
          </p>
        )}
      </div>

      {!hasActiveSearch && (
        <ScrollableCapsules className="self-start w-fit">
          {FAQ_DATA.map(category => (
            <button
              key={category.name}
              onClick={() => setActiveCategory(category.name)}
              className={cn(
                "px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
                activeCategory === category.name 
                  ? "bg-orange-500 text-black shadow-lg shadow-orange-500/20" 
                  : "text-app-muted hover:text-app-text"
              )}
            >
              {category.name}
            </button>
          ))}
        </ScrollableCapsules>
      )}

      <div className="space-y-3">
        {filteredCategories.map(category => (
          <div key={category.name} className="space-y-3">
            {(hasActiveSearch || activeCategory === category.name) && (
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-orange-500 mt-6 ml-2">
                {category.name}
              </h4>
            )}
            {(hasActiveSearch || activeCategory === category.name) && category.items.map((item) => (
              <div 
                key={item.question}
                className="bg-app-bg/30 border border-app-border rounded-2xl overflow-hidden transition-all hover:border-app-border/80"
              >
                <button
                  onClick={() => toggleItem(item.question)}
                  className="w-full flex items-center justify-between p-4 text-left group"
                >
                  <span className="text-sm font-semibold text-app-text group-hover:text-orange-500 transition-colors">
                    {item.question}
                  </span>
                  {expandedItems.includes(item.question) ? (
                    <ChevronDown className="w-4 h-4 text-orange-500" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-app-muted group-hover:text-orange-500" />
                  )}
                </button>
                <AnimatePresence>
                  {expandedItems.includes(item.question) && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="p-4 pt-0 space-y-4">
                        <div className="flex gap-4">
                          <div className="flex-1 space-y-2">
                            <span className="text-[9px] font-bold uppercase tracking-widest text-orange-500/60">Plain English</span>
                            <p className="text-sm text-app-text leading-relaxed">
                              {item.beginnerAnswer}
                            </p>
                          </div>
                        </div>

                        <div className="bg-app-bg/40 border border-app-border/50 rounded-xl p-4 space-y-2">
                          <span className="text-[9px] font-bold uppercase tracking-widest text-app-muted">Technical Deep Dive</span>
                          <p className="text-xs text-app-muted leading-relaxed font-mono">
                            {item.technicalAnswer}
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        ))}

        {filteredCategories.length === 0 && (
          <div className="py-12 text-center space-y-2">
            <p className="text-sm text-app-muted">No results found for "{searchQuery}"</p>
            <p className="text-[11px] text-app-muted/70">Try fewer or broader keywords, or clear search to browse categories.</p>
          </div>
        )}
      </div>
    </div>
  );
};
