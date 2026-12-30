export const EMAIL = "atkaridarshan04@gmail.com";
export const LINKS = {
  resume: "https://drive.google.com/file/d/1j7TD_B6cMMWz6VkXwYCfYubT49IjnLzy/view",
  github: "https://github.com/atkaridarshan04",
  linkedin: "https://www.linkedin.com/in/darshan-atkari/",
  org: "https://github.com/atkaridarshan-org",
};

export const CERTS = [
  { name: "AWS Cloud Technology Consultant Professional Certificate", by: "AWS and Coursera", year: 2026, url: "https://www.coursera.org/account/accomplishments/specialization/BG2RKH0B5PQ1" },
  { name: "MLOps Zero To Hero", by: "Udemy", year: 2026, url: "https://www.udemy.com/certificate/UC-1ae8fdcf-aafb-468a-b7a4-f85708ceb74c/" },
  { name: "Docker Foundational Professional Certificate", by: "Docker and LinkedIn", year: 2024, url: "https://www.linkedin.com/learning/certificates/87f4ada6b8a512bca8033acb7d6ac8f84e655e3a9d5b240500c94a36dd953f63" },
];

/* the five working islands of the harbour; notes are listed by slug */
export const AREAS = [
  { id: "cloud", name: "Cloud", text: "AWS from serverless to Kubernetes, written as Terraform so it can be rebuilt.", notes: ["your-app-shouldnt-connect-to-rds-as-the-master-user", "one-value-four-billed-observations"] },
  { id: "delivery", name: "Delivery", text: "CI/CD and GitOps that move a change to production, one checked step at a time.", notes: ["synced-isnt-healthy", "ephemeral-spot-baked"] },
  { id: "reliability", name: "Reliability", text: "Metrics, logs and traces that lead to the cause, not just to an alert.", notes: ["kubernetes-said-oomkilled-it-wasnt", "when-multi-az-node-groups-meet-statefulsets"] },
  { id: "security", name: "Security", text: "Scans that stop a release, and passwords that no person has to know.", notes: ["who-ran-that-query", "trust-the-pipeline-not-the-tag"] },
  { id: "ml", name: "Machine learning", text: "The road from a training run to a model that answers requests.", notes: ["from-training-to-serving-in-one-pipeline-run", "mlflow-knows-where-the-model-is-kserve-doesnt-care"] },
] as const;
export type AreaId = (typeof AREAS)[number]["id"];
