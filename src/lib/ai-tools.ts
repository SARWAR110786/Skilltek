// Directory of popular AI tools shown on /ai-tools.
// Each entry links to the tool's own official website.

export const AI_TOOL_CATEGORIES = [
  "Video",
  "Image",
  "Voice & Avatars",
  "Chat Assistants",
  "Writing",
  "Coding",
  "SEO & Marketing",
  "Productivity",
  "Design & UI",
  "Data & Analytics",
  "Automation & Agents",
  "Education & Research",
  "Music & Audio",
  "Business & Sales",
  "Security",
  "Utilities",
] as const;

export type AiToolCategory = (typeof AI_TOOL_CATEGORIES)[number];

export type AiTool = {
  name: string;
  url: string;
  category: AiToolCategory;
  text: string;
  tags: string[];
  badge?: "Trending" | "Popular" | "New" | "Taught at SkillTek";
  /** Free: no payment needed. Free plan: free with limits, paid plans for more. Left out when we have not confirmed it. */
  price?: "Free" | "Free plan" | "Paid";
};

export const AI_TOOLS: AiTool[] = [
  // Chat assistants
  { name: "ChatGPT", url: "https://chatgpt.com", category: "Chat Assistants", text: "OpenAI's assistant for writing, ideas, study help and coding.", tags: ["Chat", "Images", "Voice"], badge: "Popular", price: "Free plan" },
  { name: "Claude", url: "https://claude.ai", category: "Chat Assistants", text: "Anthropic's assistant for long documents, writing and code.", tags: ["Long context", "Docs"], price: "Free plan" },
  { name: "Gemini", url: "https://gemini.google.com", category: "Chat Assistants", text: "Google's assistant, connected to Gmail, Docs and Search.", tags: ["Google apps", "Images"], price: "Free plan" },
  { name: "Microsoft Copilot", url: "https://copilot.microsoft.com", category: "Chat Assistants", text: "Microsoft's free assistant, also built into Windows and Office.", tags: ["Office", "Web search"], price: "Free plan" },
  { name: "Grok", url: "https://grok.com", category: "Chat Assistants", text: "xAI's assistant with real-time access to posts on X.", tags: ["Real-time", "Images", "Chat"], price: "Free plan" },
  { name: "DeepSeek", url: "https://chat.deepseek.com", category: "Chat Assistants", text: "Free assistant with strong reasoning and maths.", tags: ["Reasoning", "Open model"], price: "Free" },
  { name: "Meta AI", url: "https://www.meta.ai", category: "Chat Assistants", text: "Meta's assistant, also inside WhatsApp, Instagram and Facebook.", tags: ["WhatsApp", "Images"], price: "Free" },
  { name: "Poe", url: "https://poe.com", category: "Chat Assistants", text: "Use many AI models from one app and build your own bots.", tags: ["Multi-model", "Bots", "Chat"], price: "Free plan" },
  { name: "Perplexity", url: "https://www.perplexity.ai", category: "Education & Research", text: "Answer engine that searches the web and cites sources.", tags: ["Search", "Citations", "Research"], badge: "Popular", price: "Free plan" },

  // Video
  { name: "Google Veo", url: "https://deepmind.google/models/veo/", category: "Video", text: "Google's video model with native sound and dialogue.", tags: ["Text-to-video", "Audio", "Cinematic"], badge: "Trending" },
  { name: "Runway", url: "https://runwayml.com", category: "Video", text: "AI video generation and editing tools for creators.", tags: ["Gen video", "VFX", "Editing"], badge: "Popular", price: "Free plan" },
  { name: "Kling AI", url: "https://klingai.com", category: "Video", text: "Realistic video generation with smooth motion.", tags: ["Text-to-video", "Image-to-video", "1080p"], price: "Free plan" },
  { name: "Luma Dream Machine", url: "https://lumalabs.ai/dream-machine", category: "Video", text: "Turn text or images into high-quality video.", tags: ["Image-to-video", "Extend", "Characters"], price: "Free plan" },
  { name: "Pika", url: "https://pika.art", category: "Video", text: "Quick, fun AI video effects and short clips.", tags: ["Effects", "Text-to-video", "Lip sync"], price: "Free plan" },
  { name: "Hailuo AI", url: "https://hailuoai.video", category: "Video", text: "MiniMax's video generator with strong motion.", tags: ["Text-to-video", "Image-to-video"], price: "Free plan" },
  { name: "InVideo AI", url: "https://invideo.io", category: "Video", text: "Turn a prompt into a full social or YouTube video.", tags: ["Templates", "Voiceover", "Stock media"], price: "Free plan" },
  { name: "CapCut", url: "https://www.capcut.com", category: "Video", text: "Free video editor with auto captions and AI effects.", tags: ["Editing", "Captions", "Templates"], price: "Free plan" },
  { name: "Opus Clip", url: "https://www.opus.pro", category: "Video", text: "Cut long videos into short viral clips automatically.", tags: ["Shorts", "Captions", "Virality score"], badge: "Popular", price: "Free plan" },
  { name: "Klap", url: "https://klap.app", category: "Video", text: "Turn YouTube videos into TikToks and Reels.", tags: ["Shorts", "Subtitles", "Auto cut"] },
  { name: "Descript", url: "https://www.descript.com", category: "Video", text: "Edit video and podcasts by editing the transcript.", tags: ["Transcript edit", "Overdub", "Podcast"], price: "Free plan" },
  { name: "VEED", url: "https://www.veed.io", category: "Video", text: "Online video editor with subtitles and AI avatars.", tags: ["Subtitles", "Editor", "Avatars"], price: "Free plan" },

  // Image
  { name: "Midjourney", url: "https://www.midjourney.com", category: "Image", text: "Artistic, high-quality image generation.", tags: ["Art", "Styles", "Upscale"], badge: "Popular", price: "Paid" },
  { name: "Google Nano Banana", url: "https://gemini.google.com", category: "Image", text: "Gemini's image model for edits and consistent characters.", tags: ["Image edit", "Characters"], badge: "Trending", price: "Free plan" },
  { name: "Ideogram", url: "https://ideogram.ai", category: "Image", text: "Image generator that writes clean text in pictures.", tags: ["Typography", "Posters", "Logos"], price: "Free plan" },
  { name: "Leonardo AI", url: "https://leonardo.ai", category: "Image", text: "Images, game assets and design with many styles.", tags: ["Assets", "Styles", "Canvas"], price: "Free plan" },
  { name: "Adobe Firefly", url: "https://firefly.adobe.com", category: "Image", text: "Adobe's safe-for-commercial-use image and video AI.", tags: ["Generative fill", "Commercial", "Video"], price: "Free plan" },
  { name: "Flux", url: "https://bfl.ai", category: "Image", text: "Black Forest Labs' state-of-the-art image models.", tags: ["Photoreal", "Open weights", "Pro"] },
  { name: "Stable Diffusion", url: "https://stability.ai", category: "Image", text: "Open-source image model you can run yourself.", tags: ["Open source", "Fine-tune", "Local"], price: "Free" },
  { name: "Krea", url: "https://www.krea.ai", category: "Image", text: "Real-time image generation, upscaling and video.", tags: ["Real-time", "Upscale", "Enhance"], price: "Free plan" },
  { name: "Remove.bg", url: "https://www.remove.bg", category: "Image", text: "Remove image backgrounds in one click.", tags: ["Background", "Batch"], price: "Free plan" },
  { name: "Lexica", url: "https://lexica.art", category: "Image", text: "Search AI images and the prompts behind them.", tags: ["Prompts", "Search", "Gallery"] },

  // Voice & avatars
  { name: "ElevenLabs", url: "https://elevenlabs.io", category: "Voice & Avatars", text: "Natural AI voices, voice cloning and dubbing, including Urdu.", tags: ["Text-to-speech", "Cloning", "Dubbing"], badge: "Popular", price: "Free plan" },
  { name: "HeyGen", url: "https://www.heygen.com", category: "Voice & Avatars", text: "Talking AI avatars and video translation.", tags: ["Avatars", "Translate", "Lip sync"], badge: "Trending", price: "Free plan" },
  { name: "Synthesia", url: "https://www.synthesia.io", category: "Voice & Avatars", text: "Training and business videos with AI presenters.", tags: ["Presenters", "120+ languages", "Business"], price: "Free plan" },
  { name: "D-ID", url: "https://www.d-id.com", category: "Voice & Avatars", text: "Make a photo talk with a realistic AI face.", tags: ["Talking photo", "Agents", "API"] },
  { name: "Murf AI", url: "https://murf.ai", category: "Voice & Avatars", text: "Studio-quality voiceovers for videos and ads.", tags: ["Voiceover", "Studio", "Styles"], price: "Free plan" },
  { name: "Hedra", url: "https://www.hedra.com", category: "Voice & Avatars", text: "Expressive talking characters from an image and audio.", tags: ["Characters", "Lip sync", "Video"], price: "Free plan" },
  { name: "Tavus", url: "https://www.tavus.io", category: "Voice & Avatars", text: "Personalised AI video and real-time video agents.", tags: ["Personalised", "Agents", "API"], price: "Free plan" },

  // Writing
  { name: "Grammarly", url: "https://www.grammarly.com", category: "Writing", text: "Fix grammar and improve tone everywhere you type.", tags: ["Grammar", "Tone"], price: "Free plan" },
  { name: "QuillBot", url: "https://quillbot.com", category: "Writing", text: "Paraphrase, summarise and check grammar.", tags: ["Paraphrase", "Summarise", "Citations"], price: "Free plan" },
  { name: "Jasper", url: "https://www.jasper.ai", category: "Writing", text: "On-brand marketing copy for teams.", tags: ["Brand voice", "Campaigns", "Teams"], price: "Paid" },
  { name: "Copy.ai", url: "https://www.copy.ai", category: "Writing", text: "Sales and marketing copy plus workflows.", tags: ["Copy", "Workflows", "Sales"] },
  { name: "Writesonic", url: "https://writesonic.com", category: "Writing", text: "SEO articles and blog posts with AI.", tags: ["Blogs", "SEO", "Chat"], price: "Free plan" },
  { name: "Rytr", url: "https://rytr.me", category: "Writing", text: "Low-cost writer for short content and emails.", tags: ["Emails", "Ads", "Budget"], price: "Free plan" },
  { name: "Sudowrite", url: "https://www.sudowrite.com", category: "Writing", text: "AI writing partner for fiction and stories.", tags: ["Fiction", "Brainstorm", "Rewrite"], price: "Paid" },

  // Coding
  { name: "Claude Code", url: "https://www.anthropic.com/claude-code", category: "Coding", text: "Agentic coding that builds and edits whole projects (paid plan).", tags: ["Agent", "Terminal"], price: "Paid" },
  { name: "Grok Build (Cursor)", url: "https://cursor.com", category: "Coding", text: "The Cursor code editor under its new name. It understands your whole project.", tags: ["Editor", "Agent", "Autocomplete"], badge: "Popular", price: "Free plan" },
  { name: "GitHub Copilot", url: "https://github.com/features/copilot", category: "Coding", text: "AI pair programmer inside VS Code and GitHub.", tags: ["Autocomplete", "Chat"], price: "Free plan" },
  { name: "Devin Desktop", url: "https://devin.ai/desktop", category: "Coding", text: "The Windsurf editor under its new name. Runs coding agents side by side.", tags: ["IDE", "Agent", "Flows"], price: "Free plan" },
  { name: "Replit", url: "https://replit.com", category: "Coding", text: "Describe an app and the Replit Agent builds and hosts it.", tags: ["Agent", "Hosting", "Browser IDE"], price: "Free plan" },
  { name: "Lovable", url: "https://lovable.dev", category: "Coding", text: "Build full web apps by chatting, no setup needed.", tags: ["No-code", "Web apps", "Deploy"], badge: "Trending", price: "Free plan" },
  { name: "Bolt", url: "https://bolt.new", category: "Coding", text: "Prompt, run and deploy full-stack apps in the browser.", tags: ["Full-stack", "Browser", "Deploy"], price: "Free plan" },
  { name: "v0", url: "https://v0.app", category: "Coding", text: "Vercel's AI for React interfaces and web apps.", tags: ["React", "UI", "Deploy"], price: "Free plan" },
  { name: "Tabnine", url: "https://www.tabnine.com", category: "Coding", text: "Private AI code completion for teams.", tags: ["Private", "Autocomplete", "Teams"] },

  // SEO & marketing
  { name: "Semrush", url: "https://www.semrush.com", category: "SEO & Marketing", text: "Keyword research, site audits and competitor analysis.", tags: ["Keywords", "Audit", "Competitors"], price: "Paid" },
  { name: "Surfer SEO", url: "https://surferseo.com", category: "SEO & Marketing", text: "Write and optimise content that ranks on Google.", tags: ["Content score", "SERP", "Briefs"], price: "Paid" },
  { name: "AdCreative.ai", url: "https://www.adcreative.ai", category: "SEO & Marketing", text: "Generate ad creatives built for conversions.", tags: ["Ads", "Creatives", "Scoring"], price: "Paid" },
  { name: "Predis.ai", url: "https://predis.ai", category: "SEO & Marketing", text: "Create and schedule social media posts with AI.", tags: ["Social posts", "Carousels", "Schedule"], price: "Free plan" },
  { name: "Ocoya", url: "https://www.ocoya.com", category: "SEO & Marketing", text: "Social content creation, scheduling and analytics.", tags: ["Scheduling", "Copy", "Analytics"] },
  { name: "Frase", url: "https://www.frase.io", category: "SEO & Marketing", text: "SEO research and content briefs in minutes.", tags: ["Briefs", "Research", "Optimise"], price: "Paid" },
  { name: "NeuronWriter", url: "https://neuronwriter.com", category: "SEO & Marketing", text: "Content optimisation with semantic SEO.", tags: ["NLP", "SEO", "Planner"], price: "Paid" },

  // Productivity
  { name: "Notion AI", url: "https://www.notion.com/product/ai", category: "Productivity", text: "Write, summarise and search inside your Notion notes.", tags: ["Notes", "Summaries", "Q&A"], price: "Paid" },
  { name: "Gamma", url: "https://gamma.app", category: "Productivity", text: "Create presentations, documents and web pages from a prompt.", tags: ["Slides", "Docs", "Websites"], badge: "Popular", price: "Free plan" },
  { name: "Gemini Notebook", url: "https://notebooklm.google.com", category: "Productivity", text: "NotebookLM's new name. Upload notes and PDFs, then ask questions or listen.", tags: ["Study", "Podcast"], price: "Free plan" },
  { name: "Otter.ai", url: "https://otter.ai", category: "Productivity", text: "Live meeting notes, transcripts and summaries.", tags: ["Meetings", "Transcripts", "Summaries"], price: "Free plan" },
  { name: "tl;dv", url: "https://tldv.io", category: "Productivity", text: "Record Zoom, Meet and Teams calls with AI notes.", tags: ["Recording", "Notes", "CRM"], price: "Free plan" },
  { name: "Fireflies.ai", url: "https://fireflies.ai", category: "Productivity", text: "AI notetaker that joins and summarises your meetings.", tags: ["Notetaker", "Search", "Integrations"], price: "Free plan" },
  { name: "Motion", url: "https://www.usemotion.com", category: "Productivity", text: "AI calendar that plans your day automatically.", tags: ["Calendar", "Tasks", "Planning"], price: "Paid" },
  { name: "ClickUp Brain", url: "https://clickup.com/ai", category: "Productivity", text: "AI for tasks, docs and project management.", tags: ["Projects", "Docs", "Tasks"], price: "Paid" },
  { name: "Beautiful.ai", url: "https://www.beautiful.ai", category: "Productivity", text: "Smart slide templates that design themselves.", tags: ["Slides", "Templates", "Teams"], price: "Paid" },

  // Design & UI
  { name: "Canva AI", url: "https://www.canva.com", category: "Design & UI", text: "Design posts, posters and slides with Magic Studio.", tags: ["Magic design", "Background", "Templates"], price: "Free plan" },
  { name: "Figma AI", url: "https://www.figma.com/ai/", category: "Design & UI", text: "Generate and edit UI designs inside Figma.", tags: ["UI", "Prototypes", "Make"], price: "Free plan" },
  { name: "Uizard", url: "https://uizard.io", category: "Design & UI", text: "Turn sketches or text into app mockups.", tags: ["Mockups", "Wireframes", "Screens"], price: "Free plan" },
  { name: "Visily", url: "https://www.visily.ai", category: "Design & UI", text: "Easy wireframes and UI for non-designers.", tags: ["Wireframes", "Screenshots", "Teams"], price: "Free plan" },
  { name: "Relume", url: "https://www.relume.io", category: "Design & UI", text: "Sitemaps and wireframes for websites with AI.", tags: ["Sitemaps", "Wireframes", "Webflow"], price: "Free plan" },
  { name: "Framer", url: "https://www.framer.com", category: "Design & UI", text: "Design and publish websites with AI help.", tags: ["Websites", "No-code", "Hosting"], price: "Free plan" },
  { name: "Looka", url: "https://looka.com", category: "Design & UI", text: "AI logo maker and brand kit.", tags: ["Logos", "Brand kit", "Business"], price: "Paid" },

  // Data & analytics
  { name: "Julius AI", url: "https://julius.ai", category: "Data & Analytics", text: "Chat with your spreadsheets and get charts.", tags: ["Excel", "Charts", "Analysis"], price: "Free plan" },
  { name: "Microsoft Power BI Copilot", url: "https://www.microsoft.com/power-platform/products/power-bi", category: "Data & Analytics", text: "Dashboards and reports with AI help.", tags: ["Dashboards", "Reports", "Business"] },
  { name: "Polymer", url: "https://www.polymersearch.com", category: "Data & Analytics", text: "Turn spreadsheets into interactive dashboards.", tags: ["Dashboards", "No-code", "Insights"] },
  { name: "Akkio", url: "https://www.akkio.com", category: "Data & Analytics", text: "No-code predictive analytics for agencies.", tags: ["Forecasts", "No-code", "Reports"] },
  { name: "Hex", url: "https://hex.tech", category: "Data & Analytics", text: "Data notebooks with SQL, Python and AI.", tags: ["SQL", "Python", "Notebooks"], price: "Free plan" },
  { name: "Rows", url: "https://rows.com", category: "Data & Analytics", text: "Spreadsheet with a built-in AI analyst.", tags: ["Spreadsheet", "AI analyst", "Integrations"], price: "Free plan" },

  // Automation & agents
  { name: "n8n", url: "https://n8n.io", category: "Automation & Agents", text: "Build AI agents and automations with visual workflows.", tags: ["Workflows", "AI agents", "Self-host"], badge: "Taught at SkillTek", price: "Free plan" },
  { name: "Make", url: "https://www.make.com", category: "Automation & Agents", text: "Visual automation that connects thousands of apps.", tags: ["Scenarios", "Integrations", "No-code"], price: "Free plan" },
  { name: "Zapier", url: "https://zapier.com", category: "Automation & Agents", text: "Automate tasks between apps, with AI steps.", tags: ["Zaps", "AI steps", "7,000+ apps"], badge: "Popular", price: "Free plan" },
  { name: "Manus", url: "https://manus.im", category: "Automation & Agents", text: "General AI agent that completes multi-step tasks.", tags: ["Agent", "Research", "Tasks"], badge: "Trending", price: "Free plan" },
  { name: "CrewAI", url: "https://www.crewai.com", category: "Automation & Agents", text: "Framework for teams of AI agents working together.", tags: ["Multi-agent", "Python", "Open source"], price: "Free plan" },
  { name: "Relevance AI", url: "https://relevanceai.com", category: "Automation & Agents", text: "Build an AI workforce without code.", tags: ["Agents", "No-code", "Sales"], price: "Free plan" },
  { name: "Voiceflow", url: "https://www.voiceflow.com", category: "Automation & Agents", text: "Design chat and voice agents for customer support.", tags: ["Chatbots", "Voice", "Support"], price: "Free plan" },
  { name: "Botpress", url: "https://botpress.com", category: "Automation & Agents", text: "Build AI chatbots for websites and WhatsApp.", tags: ["Chatbots", "WhatsApp", "Knowledge base"], price: "Free plan" },
  { name: "Nanonets", url: "https://nanonets.com", category: "Automation & Agents", text: "Extract data from invoices and documents automatically.", tags: ["OCR", "Documents", "Workflows"] },

  // Education & research
  { name: "Khanmigo", url: "https://www.khanmigo.ai", category: "Education & Research", text: "Khan Academy's AI tutor and teaching assistant.", tags: ["Tutor", "Teachers", "Maths"], price: "Paid" },
  { name: "Elicit", url: "https://elicit.com", category: "Education & Research", text: "Find and summarise research papers.", tags: ["Papers", "Summaries", "Reviews"], price: "Free plan" },
  { name: "Consensus", url: "https://consensus.app", category: "Education & Research", text: "Search engine that answers from scientific studies.", tags: ["Science", "Evidence", "Citations"], price: "Free plan" },
  { name: "Scite", url: "https://scite.ai", category: "Education & Research", text: "See how research papers have been cited.", tags: ["Citations", "Research", "Assistant"], price: "Paid" },
  { name: "Quizlet", url: "https://quizlet.com", category: "Education & Research", text: "AI flashcards and practice tests from your notes.", tags: ["Flashcards", "Tests", "Study"], price: "Free plan" },
  { name: "Duolingo", url: "https://www.duolingo.com", category: "Education & Research", text: "Learn English and other languages with AI practice.", tags: ["Languages", "English"], price: "Free plan" },

  // Music & audio
  { name: "Suno", url: "https://suno.com", category: "Music & Audio", text: "Create full songs with vocals from a text prompt.", tags: ["Songs", "Vocals", "Lyrics"], badge: "Trending", price: "Free plan" },
  { name: "Udio", url: "https://www.udio.com", category: "Music & Audio", text: "Generate high-quality music in any style.", tags: ["Music", "Styles", "Remix"], price: "Free plan" },
  { name: "Adobe Podcast", url: "https://podcast.adobe.com", category: "Music & Audio", text: "Make voice recordings sound studio-clean.", tags: ["Enhance speech", "Mic check"], price: "Free plan" },
  { name: "LALAL.AI", url: "https://www.lalal.ai", category: "Music & Audio", text: "Split vocals and instruments from any song.", tags: ["Stems", "Vocal remover", "Noise"] },
  { name: "Soundraw", url: "https://soundraw.io", category: "Music & Audio", text: "Royalty-free background music for videos.", tags: ["Royalty-free", "Custom length", "Video"], price: "Paid" },

  // Business & sales
  { name: "HubSpot AI", url: "https://www.hubspot.com/artificial-intelligence", category: "Business & Sales", text: "CRM with AI for emails, content and customer service.", tags: ["CRM", "Email", "Support"], price: "Free plan" },
  { name: "Apollo.io", url: "https://www.apollo.io", category: "Business & Sales", text: "Find leads and send AI-written outreach.", tags: ["Leads", "Outreach", "Data"], price: "Free plan" },
  { name: "Lavender", url: "https://www.lavender.ai", category: "Business & Sales", text: "AI coach for writing better sales emails.", tags: ["Email", "Coaching", "Sales"], price: "Free plan" },
  { name: "Tidio", url: "https://www.tidio.com", category: "Business & Sales", text: "Website live chat with an AI support agent.", tags: ["Live chat", "Support", "E-commerce"], price: "Free plan" },
  { name: "Shopify Magic", url: "https://www.shopify.com/magic", category: "Business & Sales", text: "AI for product descriptions and store content.", tags: ["E-commerce", "Products", "Email"], price: "Paid" },

  // More chat & research
  { name: "You.com", url: "https://you.com", category: "Education & Research", text: "AI search and research assistant with sources.", tags: ["Search", "Research", "Agents"], price: "Free plan" },
  { name: "SciSpace", url: "https://scispace.com", category: "Education & Research", text: "Read, explain and find research papers with AI.", tags: ["Papers", "Explain", "Literature"], price: "Free plan" },
  { name: "Speak", url: "https://www.speak.com", category: "Education & Research", text: "Practise speaking English with an AI tutor.", tags: ["English", "Speaking", "Tutor"], price: "Paid" },
  { name: "Mistral Vibe", url: "https://chat.mistral.ai", category: "Chat Assistants", text: "Mistral's fast assistant, called Le Chat before.", tags: ["Fast", "Web search"], price: "Free plan" },
  { name: "HuggingChat", url: "https://huggingface.co/chat", category: "Chat Assistants", text: "Chat with free open-source AI models.", tags: ["Open source", "Models"], price: "Free plan" },
  { name: "Qwen Chat", url: "https://chat.qwen.ai", category: "Chat Assistants", text: "Alibaba's free assistant for chat, images and code.", tags: ["Images", "Code"], price: "Free" },

  // More video & image
  { name: "Higgsfield", url: "https://higgsfield.ai", category: "Video", text: "Cinematic camera moves and effects for AI video.", tags: ["Camera moves", "Effects", "Video"], badge: "Trending", price: "Free plan" },
  { name: "Vidnoz", url: "https://www.vidnoz.com", category: "Video", text: "Free AI avatar and talking-head videos.", tags: ["Avatars", "Templates"], price: "Free plan" },
  { name: "Pictory", url: "https://pictory.ai", category: "Video", text: "Turn scripts and blog posts into videos.", tags: ["Script to video", "Stock", "Captions"] },
  { name: "Fliki", url: "https://fliki.ai", category: "Video", text: "Text to video with realistic voiceovers.", tags: ["Text-to-video", "Voices", "Social"], price: "Free plan" },
  { name: "Submagic", url: "https://www.submagic.co", category: "Video", text: "Viral-style animated captions for shorts.", tags: ["Captions", "Shorts", "B-roll"] },
  { name: "Playground", url: "https://playgroundai.com", category: "Image", text: "Design graphics and images with AI templates.", tags: ["Graphics", "Templates"], price: "Free plan" },
  { name: "Recraft", url: "https://www.recraft.ai", category: "Image", text: "Vector art, icons and brand-consistent images.", tags: ["Vectors", "Icons", "Brand styles"], price: "Free plan" },
  { name: "Magnific", url: "https://www.magnific.com", category: "Image", text: "Freepik's new name. Image, video and upscaling tools together.", tags: ["Suite", "Upscale", "Video"], price: "Free plan" },
  { name: "Clipdrop", url: "https://clipdrop.co", category: "Image", text: "Quick image edits: relight, clean up, upscale.", tags: ["Edit", "Relight", "Upscale"] },

  // More voice & avatars
  { name: "Resemble AI", url: "https://www.resemble.ai", category: "Voice & Avatars", text: "Voice cloning with deepfake detection.", tags: ["Cloning", "Detection", "API"] },
  { name: "Elai.io", url: "https://elai.io", category: "Voice & Avatars", text: "Training videos with AI presenters from text.", tags: ["Presenters", "Training", "Slides"] },
  { name: "Captions", url: "https://www.captions.ai", category: "Voice & Avatars", text: "AI creators, eye contact fix and auto captions.", tags: ["Creators", "Captions", "Mobile"], price: "Paid" },

  // More writing & SEO
  { name: "Anyword", url: "https://www.anyword.com", category: "Writing", text: "Marketing copy with predicted performance scores.", tags: ["Scores", "Ads", "Brand"], price: "Paid" },
  { name: "Writer", url: "https://writer.com", category: "Writing", text: "Enterprise AI writing with company style rules.", tags: ["Enterprise", "Style guide", "Agents"], price: "Paid" },
  { name: "Wordtune", url: "https://www.wordtune.com", category: "Writing", text: "Rewrite sentences to sound clearer and natural.", tags: ["Rewrite", "Tone", "Summaries"], price: "Free plan" },
  { name: "Clearscope", url: "https://www.clearscope.io", category: "SEO & Marketing", text: "Content grading for higher search rankings.", tags: ["Grading", "Keywords", "Reports"], price: "Paid" },
  { name: "MarketMuse", url: "https://www.marketmuse.com", category: "SEO & Marketing", text: "Content strategy and topic planning with AI.", tags: ["Strategy", "Topics", "Briefs"], price: "Paid" },
  { name: "Albert.ai", url: "https://albert.ai", category: "SEO & Marketing", text: "Autonomous AI for running digital ad campaigns.", tags: ["Ads", "Autonomous", "Paid media"], price: "Paid" },
  { name: "Ubersuggest", url: "https://neilpatel.com/ubersuggest/", category: "SEO & Marketing", text: "Simple keyword ideas and site audits.", tags: ["Keywords", "Audit"], price: "Free plan" },
  { name: "Buffer AI", url: "https://buffer.com/ai-assistant", category: "SEO & Marketing", text: "Write and schedule social posts in one place.", tags: ["Scheduling", "Posts"], price: "Free plan" },

  // More coding
  { name: "BLACKBOX AI", url: "https://www.blackbox.ai", category: "Coding", text: "Coding assistant for chat, autocomplete and agents.", tags: ["Code chat", "Autocomplete", "Agent"], price: "Free plan" },
  { name: "Google AI Studio", url: "https://aistudio.google.com", category: "Coding", text: "Try Gemini models free and build apps with them.", tags: ["Gemini API", "Prototypes"], price: "Free" },
  { name: "Firebase Studio", url: "https://firebase.studio", category: "Coding", text: "Google's browser workspace to build full-stack AI apps.", tags: ["Full-stack", "Browser", "Deploy"], price: "Free" },

  // More productivity & design
  { name: "Mem", url: "https://get.mem.ai", category: "Productivity", text: "AI notes that organise themselves.", tags: ["Notes", "Search", "Organise"], price: "Free plan" },
  { name: "Dora", url: "https://www.dora.run", category: "Design & UI", text: "Build animated 3D websites with AI.", tags: ["3D", "Websites", "No-code"], price: "Free plan" },
  { name: "Durable", url: "https://durable.co", category: "Design & UI", text: "A business website built in 30 seconds.", tags: ["Websites", "Small business", "CRM"], price: "Free plan" },
  { name: "Luzmo", url: "https://www.luzmo.com", category: "Data & Analytics", text: "Embedded analytics dashboards for apps.", tags: ["Embedded", "Dashboards", "SaaS"], price: "Paid" },
  { name: "Docparser", url: "https://docparser.com", category: "Automation & Agents", text: "Pull data from PDFs and documents automatically.", tags: ["PDF", "Parsing", "Integrations"], price: "Paid" },
  { name: "Browserless", url: "https://www.browserless.io", category: "Automation & Agents", text: "Run browsers in the cloud for automation and agents.", tags: ["Browser", "API", "Scraping"], price: "Free plan" },
  { name: "Lindy", url: "https://www.lindy.ai", category: "Automation & Agents", text: "AI assistants for email, meetings and support.", tags: ["Assistants", "Email", "No-code"], price: "Free plan" },
  { name: "Gumloop", url: "https://www.gumloop.com", category: "Automation & Agents", text: "Drag-and-drop AI automations for teams.", tags: ["Workflows", "No-code", "AI"], price: "Free plan" },
  { name: "Flowise", url: "https://flowiseai.com", category: "Automation & Agents", text: "Open-source builder for AI agents and chatbots.", tags: ["Open source", "LLM apps", "Visual"], price: "Free plan" },

  // More music
  { name: "Mubert", url: "https://mubert.com", category: "Music & Audio", text: "Endless royalty-free AI music streams.", tags: ["Royalty-free", "Streams", "Creators"], price: "Free plan" },
  { name: "Boomy", url: "https://boomy.com", category: "Music & Audio", text: "Make songs in seconds and release them.", tags: ["Songs", "Release", "Easy"], price: "Free plan" },
  { name: "AIVA", url: "https://www.aiva.ai", category: "Music & Audio", text: "AI composer for soundtracks and themes.", tags: ["Composer", "Soundtracks", "MIDI"], price: "Free plan" },

  // More business & sales
  { name: "PandaDoc AI", url: "https://www.pandadoc.com", category: "Business & Sales", text: "Proposals and contracts written and sent with AI.", tags: ["Proposals", "E-sign", "Contracts"] },
  { name: "Regie.ai", url: "https://www.regie.ai", category: "Business & Sales", text: "AI agents for sales prospecting.", tags: ["Prospecting", "Agents", "Email"], price: "Paid" },
  { name: "Humantic AI", url: "https://humantic.ai", category: "Business & Sales", text: "Buyer personality insights for sales calls.", tags: ["Personality", "Insights", "Sales"] },
  { name: "Outplay", url: "https://outplayhq.com", category: "Business & Sales", text: "Multichannel sales outreach with AI.", tags: ["Outreach", "Sequences", "Email"], price: "Paid" },
  { name: "Klenty", url: "https://www.klenty.com", category: "Business & Sales", text: "Sales engagement and email cadences.", tags: ["Cadences", "Email", "CRM"], price: "Paid" },

  // Security
  { name: "Darktrace", url: "https://darktrace.com", category: "Security", text: "Self-learning AI that detects cyber threats.", tags: ["Threats", "Network", "Enterprise"], price: "Paid" },
  { name: "SentinelOne", url: "https://www.sentinelone.com", category: "Security", text: "AI endpoint protection against malware and attacks.", tags: ["Endpoint", "EDR", "Purple AI"], price: "Paid" },
  { name: "CrowdStrike", url: "https://www.crowdstrike.com", category: "Security", text: "AI-native platform that stops breaches.", tags: ["Endpoint", "Cloud", "Threat intel"], price: "Paid" },
  { name: "Huntress", url: "https://www.huntress.com", category: "Security", text: "Managed threat detection for small businesses.", tags: ["SMB", "Managed", "EDR"], price: "Paid" },
  { name: "CrowdSec", url: "https://www.crowdsec.net", category: "Security", text: "Free, crowd-powered protection for servers.", tags: ["Open source", "Servers"], price: "Free plan" },
  { name: "UpGuard", url: "https://www.upguard.com", category: "Security", text: "Monitor data leaks and vendor security risk.", tags: ["Risk", "Leaks", "Vendors"] },

  // Utilities
  { name: "Cleanup.pictures", url: "https://cleanup.pictures", category: "Utilities", text: "Erase objects, people or text from photos.", tags: ["Erase", "Photos"], price: "Free plan" },
  { name: "Upscale.media", url: "https://www.upscale.media", category: "Utilities", text: "Upscale and sharpen images up to 4x.", tags: ["Upscale", "Enhance"], price: "Free plan" },
  { name: "TinyWow", url: "https://tinywow.com", category: "Utilities", text: "Free PDF, image, video and writing tools.", tags: ["PDF", "Converters"], price: "Free plan" },
  { name: "iLovePDF", url: "https://www.ilovepdf.com", category: "Utilities", text: "Merge, split, compress and convert PDFs.", tags: ["PDF", "Convert"], price: "Free plan" },
  { name: "Photoroom", url: "https://www.photoroom.com", category: "Utilities", text: "Product photos with clean backgrounds.", tags: ["Product photos", "Background", "Mobile"], price: "Free plan" },
  { name: "Let's Enhance", url: "https://letsenhance.io", category: "Utilities", text: "Increase image resolution without losing quality.", tags: ["Upscale", "Print", "Batch"], price: "Free plan" },
  { name: "TurboScribe", url: "https://turboscribe.ai", category: "Utilities", text: "Transcribe audio and video to text, including Urdu.", tags: ["Transcribe", "Urdu"], price: "Free plan" },
];

/** Tools with no picture in /public/ai-logos. They show their first letter. */
const NO_LOGO = new Set(["Dora"]);
export const toolLogo = (name: string) =>
  NO_LOGO.has(name) ? null : `/ai-logos/${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.webp`;
