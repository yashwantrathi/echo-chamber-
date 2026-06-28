# Echo Chamber 🌐🧠

**Echo Chamber** is an AI-powered, bias-aware metasearch engine and visualization platform. It explores the hidden biases, narrative clusters, and polarization inherent in today's media and social discussions by fetching real-time data from NewsAPI and Reddit.

The platform ranks search results using classic Information Retrieval models (BM25, TF-IDF, Boolean), clusters documents via K-Means, evaluates sentiment and bias using NLP, and presents the entire ecosystem in an interactive 3D graph.

---

## ✨ Features

- 🔍 **Multi-Model Retrieval**: Rank documents using classic algorithms including **BM25**, **TF-IDF**, and **Boolean** searches.
- ⚖️ **Bias Analysis & Scoring**: Detect document polarity (progressive vs. conservative leaning) using HuggingFace AI models and robust sentiment analysis.
- 🌌 **3D Knowledge Graph**: Explore narrative clusters via an interactive 3D force-directed graph built with `react-force-graph-3d`.
- 📊 **Echo Chamber Score**: See a live polarization index based on cluster distances and topic duplication.
- 🌗 **Split-Reality View**: Compare how topics are presented to different ideological personas side-by-side.
- 📈 **IR Evaluation Dashboard**: Submit relevance feedback (LLM-as-a-judge or manual) to calculate precision, recall, and compare retrieval model effectiveness.
- 🔮 **Query Expansion**: Automatically expands search queries with contextual synonyms for broader topic coverage.

---

## 🛠️ Tech Stack

### Frontend
- **React.js** (Vite)
- **Three.js** & **React Force Graph 3D** (Visualizations)
- **Vanilla CSS** (Custom animated UI/UX)
- **html2canvas & jspdf** (Exporting functionality)

### Backend
- **Node.js** & **Express**
- **node-fetch** (Parallel fetching from external APIs)
- **Custom NLP Modules**:
  - `cluster.js` - Document clustering
  - `sentiment.js` - Sentiment analysis
  - `bias.js` - AI-powered bias estimation
  - `queryExpansion.js` - Synonyms & context expansion
  - `evaluation.js` - IR metrics & Feedback loop

---

## 🚀 Getting Started

Follow these instructions to set up the project locally.

### Prerequisites
- [Node.js](https://nodejs.org/en/) (v16 or higher recommended)
- A free [NewsAPI](https://newsapi.org/) key
- A free [HuggingFace API](https://huggingface.co/settings/tokens) key

### 1. Backend Setup

1. Open a terminal and navigate to the `backend` directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up environment variables:
   - Copy the `.env.example` file to `.env`:
     ```bash
     cp .env.example .env
     ```
   - Open `.env` and fill in your API keys:
     ```env
     NEWS_API_KEY=your_news_api_key_here
     HUGGINGFACE_API_KEY=your_huggingface_api_key_here
     PORT=3001
     ```
4. Start the backend server:
   ```bash
   npm run dev
   ```

### 2. Frontend Setup

1. Open a new terminal window and navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```

4. The application should now be running on `http://localhost:5173`.

---

## 📁 Project Structure

```text
echo-chamber/
├── backend/
│   ├── fetchers/       # Integrations with NewsAPI and Reddit
│   ├── nlp/            # Natural Language Processing algorithms (Bias, Clustering, Sentiment)
│   ├── .env.example    # Example environment variables
│   ├── package.json    # Backend dependencies
│   └── server.js       # Express server and API routes
├── frontend/
│   ├── public/         # Static assets
│   ├── src/
│   │   ├── components/ # React UI components (Graph3D, EchoHeatmap, SplitRealityView, etc.)
│   │   ├── hooks/      # Custom React hooks (useSearch, useRelevanceFeedback)
│   │   ├── App.jsx     # Main React application
│   │   ├── index.css   # Global styling and animations
│   │   └── main.jsx    # React DOM entry point
│   ├── package.json    # Frontend dependencies
│   └── vite.config.js  # Vite bundler configuration
├── .gitignore          # Ignored files for git (node_modules, .env, etc.)
└── README.md           # This file!
```

---

## 📝 License
This project is open source and available under the [MIT License](LICENSE).
