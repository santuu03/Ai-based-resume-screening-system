/**
 * data/jdTemplates.js
 * ────────────────────
 * Predefined job description templates.
 * Each entry has a short display label and FULL job description text
 * so the NLP/TF-IDF scorer receives a realistic, complete JD.
 *
 * When a user selects a template, the full `text` is injected into
 * the job description textarea and can be freely edited before analysis.
 */

const JD_TEMPLATES = [
  // ── 0. Software Developer (Fresher) ───────────────────────────
  {
    id:       'software-developer-fresher',
    label:    'Software Developer (Fresher)',
    category: 'Software Engineering',
    text: `Job Title: Software Developer (Fresher / Entry-Level)
Location: On-site / Hybrid
Experience: 0–1 Years (Fresh Graduates Welcome)

About the Role:
We are looking for a Software Developer (Fresher) with a strong foundation in computer science and programming concepts.

The candidate should have knowledge of programming languages such as Python, Java, or JavaScript, and a basic understanding of data structures, algorithms, and object-oriented programming.

Key Responsibilities:
- Write clean, efficient, and well-documented code in Python, Java, or JavaScript.
- Develop and maintain software applications based on team requirements.
- Participate in code reviews, testing, and debugging activities.
- Work on academic-level and real-world projects under senior developer guidance.
- Learn and adapt to new tools and frameworks quickly.
- Collaborate with team members using version control systems like Git.

Required Skills:
- Programming languages: Python, Java, or JavaScript
- Data structures and algorithms (arrays, linked lists, trees, sorting)
- Object-oriented programming (OOP) concepts
- Basic web technologies: HTML, CSS, JavaScript
- Database fundamentals: MySQL or MongoDB
- Version control: Git and GitHub
- Problem-solving and logical thinking

Preferred / Bonus Skills:
- Exposure to frameworks like Django, Spring Boot, or React.js
- Basic understanding of REST APIs and JSON
- Familiarity with Linux/Unix commands
- Knowledge of SDLC (Software Development Life Cycle)

Education:
- B.E. / B.Tech / MCA / B.Sc. in Computer Science, Information Technology, or equivalent.

Who Should Apply:
- Fresh graduates or final-year students with hands-on project experience
- Candidates who have completed internships or built personal/academic projects
- Candidates willing to learn and grow in a professional development environment`,
  },
  // ── 1. Full Stack Developer (Fresher) ──────────────────────────
  {
    id:       'fullstack-fresher',
    label:    'Full Stack Developer (Fresher)',
    category: 'Web Development',
    text: `Job Title: Full Stack Developer (Fresher)
Location: Hybrid / Remote
Experience: 0–1 Years (Freshers Welcome)

About the Role:
We are looking for a motivated full stack developer fresher to join our growing engineering team. You will work on both frontend and backend components of our web application, collaborating closely with senior developers and designers.

Key Responsibilities:
- Develop and maintain web applications using HTML, CSS, JavaScript, and React.js on the frontend.
- Build and integrate RESTful APIs using Node.js or Python (Flask/Django) on the backend.
- Write clean, maintainable, and well-documented code.
- Participate in code reviews and follow best practices.
- Work with databases such as MySQL or MongoDB.
- Assist in debugging, testing, and deployment of features.
- Learn and adapt quickly to new technologies as needed.

Required Skills:
- HTML5, CSS3, JavaScript (ES6+)
- React.js or Vue.js (basic knowledge acceptable)
- Node.js or Python (Flask or Django)
- REST API development and integration
- SQL (MySQL / PostgreSQL) or NoSQL (MongoDB)
- Git and GitHub version control
- Basic understanding of HTTP, JSON, and web security

Preferred / Bonus Skills:
- Experience with Docker or basic cloud services (AWS / GCP)
- Familiarity with Agile / Scrum methodology
- Exposure to CI/CD pipelines
- Responsive web design with Bootstrap or Tailwind CSS

Education:
- B.E. / B.Tech in Computer Science, IT, or equivalent.

What We Offer:
- Mentorship from experienced engineers
- Flexible working hours
- Real-world project exposure from day one`,
  },

  // ── 2. Python Developer ────────────────────────────────────────
  {
    id:       'python-developer',
    label:    'Python Developer',
    category: 'Backend',
    text: `Job Title: Python Developer
Location: On-site / Hybrid
Experience: 0–2 Years

About the Role:
We are seeking a Python Developer to design, develop, and maintain scalable backend systems. You will work with data pipelines, REST APIs, and automation scripts.

Key Responsibilities:
- Develop backend services and REST APIs using Python (Flask or Django or FastAPI).
- Write efficient, reusable Python code following PEP8 standards.
- Work with relational databases (PostgreSQL, MySQL) and NoSQL (MongoDB, Redis).
- Build and maintain data processing pipelines and automation scripts.
- Integrate third-party APIs and services.
- Write unit tests and participate in code reviews.
- Collaborate with frontend and DevOps teams.

Required Skills:
- Python 3.x (strong fundamentals)
- Flask, Django, or FastAPI
- REST API design and development
- SQL — PostgreSQL or MySQL
- ORM frameworks (SQLAlchemy, Django ORM)
- Git, GitHub / GitLab
- JSON, XML data formats
- Basic understanding of Linux/Unix commands

Preferred Skills:
- Experience with NumPy, Pandas, or Scikit-learn
- Knowledge of Docker and containerisation
- Familiarity with Celery, Redis for task queues
- AWS Lambda or GCP Cloud Functions
- Unit testing with pytest

Education:
- B.E. / B.Tech / M.Sc. in Computer Science, IT, or related field.`,
  },

  // ── 3. Data Analyst ───────────────────────────────────────────
  {
    id:       'data-analyst',
    label:    'Data Analyst',
    category: 'Data & Analytics',
    text: `Job Title: Data Analyst
Location: Hybrid
Experience: 0–2 Years

About the Role:
We are looking for a detail-oriented Data Analyst to help our team make data-driven decisions. You will collect, clean, analyse, and visualise datasets to derive actionable business insights.

Key Responsibilities:
- Collect, clean, and pre-process large datasets from multiple sources.
- Perform exploratory data analysis (EDA) to identify trends and patterns.
- Build dashboards and visualisations using Power BI, Tableau, or Python (Matplotlib, Seaborn).
- Write and optimise SQL queries to extract and manipulate data.
- Collaborate with business stakeholders to understand and fulfil reporting needs.
- Prepare clear reports and present findings to non-technical teams.
- Maintain data quality standards and documentation.

Required Skills:
- SQL (MySQL, PostgreSQL, or MS SQL Server)
- Microsoft Excel (pivot tables, VLOOKUP, charts)
- Python (Pandas, NumPy, Matplotlib, Seaborn) or R
- Data visualisation — Power BI or Tableau
- Statistics — mean, median, standard deviation, correlation
- Data cleaning and ETL processes

Preferred Skills:
- Experience with Google Analytics or Adobe Analytics
- Knowledge of machine learning basics
- Familiarity with big data tools (Hadoop, Spark)
- Cloud data warehouses (BigQuery, Snowflake)

Education:
- B.E. / B.Tech / B.Sc. in Computer Science, Statistics, Mathematics, or IT.`,
  },

  // ── 4. Machine Learning Engineer ──────────────────────────────
  {
    id:       'ml-engineer',
    label:    'Machine Learning Engineer',
    category: 'AI / ML',
    text: `Job Title: Machine Learning Engineer
Location: Remote / Hybrid
Experience: 1–3 Years

About the Role:
We are hiring a Machine Learning Engineer to design, build, and deploy ML models that solve real-world problems. You will work alongside data scientists and software engineers to bring models into production.

Key Responsibilities:
- Design, train, and evaluate machine learning models using Python.
- Pre-process and transform datasets for supervised, unsupervised, and deep learning tasks.
- Deploy ML models as REST APIs using Flask, FastAPI, or cloud ML services.
- Work with NLP models, recommendation systems, or computer vision (depending on team).
- Monitor model performance in production and retrain as needed.
- Write clean, documented, and tested Python code.
- Collaborate with data engineers to manage data pipelines.

Required Skills:
- Python (NumPy, Pandas, Scikit-learn)
- Machine learning algorithms — regression, classification, clustering, decision trees
- Deep learning frameworks — TensorFlow or PyTorch
- Natural Language Processing (NLP) — tokenisation, TF-IDF, word embeddings
- Model evaluation metrics — accuracy, precision, recall, F1, ROC-AUC
- Data pre-processing and feature engineering
- Git version control

Preferred Skills:
- Experience with Hugging Face Transformers, BERT, or GPT
- MLOps tools (MLflow, DVC, Kubeflow)
- Docker for model containerisation
- AWS SageMaker, GCP Vertex AI, or Azure ML
- SQL and NoSQL databases

Education:
- B.Tech / M.Tech / M.Sc. in Computer Science, AI, Data Science, or related field.`,
  },

  // ── 5. Frontend Developer (React) ─────────────────────────────
  {
    id:       'frontend-react',
    label:    'Frontend Developer (React)',
    category: 'Web Development',
    text: `Job Title: Frontend Developer — React.js
Location: Hybrid
Experience: 0–2 Years

About the Role:
We are looking for a Frontend Developer with strong React.js skills to build beautiful, fast, and accessible user interfaces for our web platform.

Key Responsibilities:
- Build responsive, cross-browser compatible web interfaces using React.js.
- Manage application state with Redux, Context API, or Zustand.
- Consume REST APIs and GraphQL endpoints using Axios or Fetch.
- Write reusable, well-structured components following best practices.
- Implement UI designs from Figma or Adobe XD with pixel accuracy.
- Optimise frontend performance (lazy loading, code splitting, memoisation).
- Write unit and integration tests using Jest and React Testing Library.
- Collaborate with backend developers and UI/UX designers.

Required Skills:
- HTML5, CSS3, JavaScript (ES6+)
- React.js (hooks, functional components, lifecycle)
- State management — Redux or Context API
- REST API integration with Axios or Fetch
- CSS frameworks — Tailwind CSS or Bootstrap
- Responsive design and media queries
- Git, GitHub, and pull request workflows

Preferred Skills:
- TypeScript
- Next.js for server-side rendering
- GraphQL (Apollo Client)
- Storybook for component documentation
- Webpack / Vite build tools

Education:
- B.E. / B.Tech in Computer Science, IT, or equivalent.`,
  },

  // ── 6. DevOps Engineer ────────────────────────────────────────
  {
    id:       'devops-engineer',
    label:    'DevOps Engineer',
    category: 'Infrastructure',
    text: `Job Title: DevOps Engineer
Location: Remote / Hybrid
Experience: 1–3 Years

About the Role:
We are looking for a DevOps Engineer to automate our build, test, and deployment pipelines and ensure the reliability and scalability of our infrastructure.

Key Responsibilities:
- Design, implement, and maintain CI/CD pipelines using Jenkins, GitHub Actions, or GitLab CI.
- Manage cloud infrastructure on AWS, GCP, or Azure.
- Containerise applications using Docker and orchestrate using Kubernetes.
- Monitor system health using Prometheus, Grafana, or Datadog.
- Automate infrastructure provisioning using Terraform or Ansible.
- Collaborate with development teams to improve deployment workflows.
- Ensure security best practices in infrastructure (IAM, VPC, SSL/TLS).
- Write shell scripts and Python automation scripts.

Required Skills:
- Linux/Unix system administration
- Docker and Docker Compose
- Kubernetes (kubectl, Helm charts)
- CI/CD — Jenkins, GitHub Actions, or GitLab CI
- Cloud platforms — AWS (EC2, S3, RDS, Lambda) or GCP or Azure
- Infrastructure as Code — Terraform or Ansible
- Git, GitHub, version control workflows
- Bash / Shell scripting

Preferred Skills:
- AWS certifications (Solutions Architect, DevOps Engineer)
- Service mesh (Istio)
- ELK Stack (Elasticsearch, Logstash, Kibana)
- Python for automation
- Microservices architecture

Education:
- B.E. / B.Tech in Computer Science, IT, or related field.`,
  },
];

export default JD_TEMPLATES;
