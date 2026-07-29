export type Interview = {
  id: string;
  user_id: string;
  company: string;
  role: string;
  interview_date: string;
  raw_notes: string;
  created_at: string;
};

export type ExtractedTopic = {
  id: string;
  interview_id: string;
  topic: string;
  summary: string;
  confidence: number;
  created_at: string;
};

export type ExtractedTopicInput = {
  topic: string;
  summary: string;
  confidence: number;
};

export type PrepInsights = {
  recurring_gaps: string[];
  study_priorities: string[];
  one_encouraging_observation: string;
};

export type ConfidenceTrendPoint = {
  date: string;
  label: string;
  averageConfidence: number;
};

export type TopicConfidenceTrend = {
  topic: string;
  points: ConfidenceTrendPoint[];
};
