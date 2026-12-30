import type { ImageMetadata } from "astro";
import type { AreaId } from "@/lib/me";
import type { SYMBOLS } from "@/lib/symbols";
import cloudnative from "@/assets/projects/arch/cloudnative.gif";
import cloudnativeStill from "@/assets/projects/arch/cloudnative-still.webp";
import mlops from "@/assets/projects/arch/mlops.svg";
import aws from "@/assets/projects/arch/aws.svg";
import awsDark from "@/assets/projects/arch/aws-dark.svg";
import org from "@/assets/projects/arch/org.svg";
import orgDark from "@/assets/projects/arch/org-dark.svg";
import devsecops from "@/assets/projects/arch/devsecops.svg";
import devsecopsDark from "@/assets/projects/arch/devsecops-dark.svg";
import ship from "@/assets/scenes/ship.svg";
import observatory from "@/assets/scenes/observatory.svg";
import clouds from "@/assets/scenes/clouds.svg";
import city from "@/assets/scenes/city.svg";
import castle from "@/assets/scenes/castle.svg";

const GH = "https://github.com/atkaridarshan04";

/* One box of the clickable flow, on a grid that reads left to right. The boxes are the steps, in this order.
   `text` is what it does, shown when the box is picked. */
export type Box = { id: string; at: [col: number, row: number]; name: string; sub: string; color: "red" | "blue" | "green" | "yellow" | "ink"; icon: keyof typeof SYMBOLS; text: string };
/* `world` is what the flow looks like, matched to the subject of the project */
export type Arch = { world: "port" | "city" | "lab" | "castle"; boxes: Box[]; links: [from: string, to: string][] };
/* `picture` is the diagram from the repository, `about` says what it shows; `flow` is the clickable version,
   `shots` are screenshots from the repository, by path in src/assets/projects.
   `pictureDark` is the same diagram for dark mode, `still` the one that does not move. `aka` is the name on GitHub, where it differs. `scene` is the drawing behind the project there;
   `daylight` marks a sky bright enough to need dark text. */
export type Project = { slug: string; name: string; aka?: string; url: string; areas: AreaId[]; summary: string; tools: string[]; picture: ImageMetadata; pictureDark?: ImageMetadata; still?: ImageMetadata; scene: ImageMetadata; daylight?: true; about: Record<"What it is" | "How it runs" | "What to notice", string>; flow?: Arch; shots?: { file: string; name: string }[] };

/* The main projects only. A tool is listed only where the repository uses it. The flows follow the
   architecture section of each repository. */
export const PROJECTS: Project[] = [
  {
    slug: "atkaridarshan-org",
    name: "Platform Engineering on AWS",
    aka: "atkaridarshan-org",
    url: "https://github.com/atkaridarshan-org",
    areas: ["delivery"],
    summary: "An internal developer platform, set up like a company's: shared CI/CD, GitOps delivery to EKS and a self-service portal.",
    tools: ["Kubernetes", "AWS", "Terraform", "GitHub Actions", "ArgoCD", "Kargo", "Argo Rollouts", "Kyverno", "Helm", "Sigstore", "Trivy", "Backstage", "Grafana"],
    picture: org,
    pictureDark: orgDark,
    scene: city,
    shots: [
      { file: "org/backstage.webp", name: "Backstage: every service in one place" },
      { file: "org/kargo.jpg", name: "Kargo: versions move from dev to prod" },
      { file: "org/argocd.webp", name: "Argo CD: the cluster stays equal to Git" },
      { file: "org/grafana.webp", name: "Grafana: traffic, load and logs" },
    ],
    about: {
      "What it is": "The shared platform of a small company, built in the open. One team runs it, another ships a demo bookstore on it, and a new service starts from a form instead of tickets.",
      "How it runs": "Every merge is built, scanned and signed, and lands in dev by itself. A version tag goes to staging, waits for a pull request to be merged, and then prod gets exactly what staging ran.",
      "What to notice": "All services share one pipeline and one chart. So a single rule in the cluster can refuse any platform image that pipeline did not sign.",
    },
    flow: {
      world: "city",
      boxes: [
        { id: "backstage", at: [0, 0], name: "Backstage", sub: "Developer portal", color: "yellow", icon: "dashboard", text: "Where a team starts: create a service from a form, and see its runs, pods and owner." },
        { id: "merge", at: [0, 1], name: "Service repo", sub: "Merge or tag", color: "ink", icon: "code", text: "A merge goes to dev. A version tag is a release, for staging and prod." },
        { id: "ci", at: [1, 1], name: "Shared CI", sub: "Build, scan, sign", color: "red", icon: "play", text: "One set of workflows builds every image, scans it, signs it and lists its contents." },
        { id: "ecr", at: [2, 1], name: "Amazon ECR", sub: "Signed images", color: "blue", icon: "crate", text: "Keeps the images. A version name always stands for a signed image." },
        { id: "kargo", at: [3, 1], name: "Kargo", sub: "Promotes", color: "red", icon: "release", text: "Writes the new version to the GitOps repository. For prod it opens a pull request, and merging that is the approval." },
        { id: "argocd", at: [4, 1], name: "Argo CD", sub: "Deploys to EKS", color: "red", icon: "sync", text: "Makes the cluster match Git." },
        { id: "dev", at: [5, 0], name: "dev", sub: "Every merge", color: "green", icon: "spark", text: "Gets every merge by itself." },
        { id: "staging", at: [5, 1], name: "staging", sub: "Releases", color: "green", icon: "eye", text: "Gets each release by itself." },
        { id: "kyverno", at: [3, 2], name: "Kyverno", sub: "Refuses unsigned", color: "blue", icon: "shield", text: "In project namespaces, refuses any platform image that the shared CI did not sign." },
        { id: "prod", at: [5, 2], name: "prod", sub: "After approval", color: "green", icon: "pulse", text: "Can start as a canary on a few pods. If it fails there, the old version comes back by itself." },
      ],
      links: [["backstage", "merge"], ["merge", "ci"], ["ci", "ecr"], ["ecr", "kargo"], ["kargo", "argocd"], ["argocd", "dev"], ["argocd", "staging"], ["argocd", "prod"], ["kyverno", "prod"]],
    },
  },
  {
    slug: "cloudnative-devops-blueprint",
    name: "CloudNative DevOps Blueprint",
    url: `${GH}/cloudnative-devops-blueprint`,
    areas: ["delivery", "reliability"],
    summary: "A full-stack app taken from Docker to Kubernetes, with GitOps delivery, canary releases and one place for metrics and logs.",
    tools: ["Kubernetes", "ArgoCD", "Kargo", "Helm", "Argo Rollouts", "Prometheus", "Grafana", "Istio", "Kyverno", "Kustomize", "Terraform", "Jenkins", "Vault"],
    picture: cloudnative,
    still: cloudnativeStill,
    scene: ship,
    shots: [
      { file: "cloudnative/argocd.webp", name: "Argo CD: dev, staging and prod, all healthy" },
      { file: "cloudnative/kargo.webp", name: "Kargo: prod waits for an approval" },
      { file: "cloudnative/rollouts.webp", name: "Argo Rollouts: a canary with 20% of the traffic" },
      { file: "cloudnative/kiali.webp", name: "Kiali: how requests move between services" },
      { file: "cloudnative/grafana.webp", name: "Grafana: network traffic of every pod" },
      { file: "cloudnative/kyverno.webp", name: "Kyverno: an unsigned image is refused" },
    ],
    about: {
      "What it is": "A bookstore app with a complete delivery setup around it. The repository has a beginner version, this full one, and one that runs on AWS EKS.",
      "How it runs": "Jenkins checks the code, builds the image and writes its new version to Git. Argo CD sees the change and deploys it, while Prometheus and Grafana watch the result.",
      "What to notice": "The diagram is the core. The next tab shows what comes on top: step-by-step promotion with Kargo, canary releases, secrets in Vault, and rules on what may enter the cluster. The repository shows most of them one at a time.",
    },
    flow: {
      world: "port",
      boxes: [
        { id: "registry", at: [0, 1], name: "Image registry", sub: "New version", color: "ink", icon: "crate", text: "A git push ends in a new image. Everything after this point starts from that image." },
        { id: "kargo", at: [1, 1], name: "Kargo", sub: "Promotes", color: "red", icon: "release", text: "Watches the registry and moves the version from dev to staging to prod. Each move is a pull request." },
        { id: "argocd", at: [2, 1], name: "Argo CD", sub: "Syncs", color: "red", icon: "sync", text: "Keeps each environment equal to its Kustomize overlay in Git." },
        { id: "kyverno", at: [2, 0], name: "Kyverno", sub: "Checks the rules", color: "blue", icon: "shield", text: "Checks everything that enters the cluster, together with Pod Security Admission." },
        { id: "rollouts", at: [3, 1], name: "Argo Rollouts", sub: "Canary release", color: "green", icon: "pulse", text: "Runs the new version of the frontend and backend next to the old one before it takes over." },
        { id: "istio", at: [3, 0], name: "Istio", sub: "Splits traffic", color: "green", icon: "split", text: "Sends a share of the traffic to the canary, and encrypts every connection between services." },
        { id: "vault", at: [2, 2], name: "Vault", sub: "Keeps secrets", color: "blue", icon: "lock", text: "Holds the MongoDB credentials, so they never touch Git." },
        { id: "eso", at: [3, 2], name: "External Secrets", sub: "Copies secrets", color: "blue", icon: "key", text: "Reads the credentials from Vault and turns them into a Kubernetes secret." },
        { id: "db", at: [4, 1], name: "MongoDB", sub: "App data", color: "yellow", icon: "database", text: "The database of the app. Network policies let only the backend reach it." },
      ],
      links: [["registry", "kargo"], ["kargo", "argocd"], ["argocd", "rollouts"], ["kyverno", "rollouts"], ["istio", "rollouts"], ["rollouts", "db"], ["vault", "eso"], ["eso", "db"]],
    },
  },
  {
    slug: "mlops-platform-blueprint",
    name: "MLOps Platform Blueprint",
    url: `${GH}/mlops-platform-blueprint`,
    areas: ["ml"],
    summary: "Training to serving on Kubernetes: versioned data, a model registry, pipelines, and serving with KServe.",
    tools: ["Kubernetes", "MLflow", "DVC", "KServe", "Argo Workflows", "FastAPI"],
    picture: mlops,
    scene: observatory,
    shots: [
      { file: "mlops/run.webp", name: "MLflow: one training run and its scores" },
      { file: "mlops/registry.webp", name: "MLflow registry: version 1 is in production" },
      { file: "mlops/artifacts.webp", name: "S3: the packaged model with its code" },
      { file: "mlops/workflow.webp", name: "Argo Workflows: from training to Git in four steps" },
    ],
    about: {
      "What it is": "A model that predicts house prices, taken from a first experiment to a running service. The interesting part is not the model but everything around it.",
      "How it runs": "DVC keeps every version of the data in S3. A Kubernetes job trains the model, MLflow records the run, and KServe serves the model live. Batch predictions use the same one.",
      "What to notice": "The model is packed together with its own data preparation, so training and serving cannot drift apart. And serving reads from S3, so it keeps running when MLflow is down.",
    },
    flow: {
      world: "lab",
      boxes: [
        { id: "workflow", at: [0, 0], name: "Argo Workflows", sub: "Runs the steps", color: "red", icon: "play", text: "Starts it all and runs four steps in order: train the model, promote it, find it in S3 and write its address to Git." },
        { id: "dvc", at: [0, 1], name: "DVC and S3", sub: "Versioned data", color: "yellow", icon: "database", text: "Every version of the dataset is kept in S3, so a training run can be repeated." },
        { id: "train", at: [1, 1], name: "Training job", sub: "Kubernetes Job", color: "red", icon: "spark", text: "Pulls the data, trains the model and disappears when it is done." },
        { id: "mlflow", at: [2, 0], name: "MLflow", sub: "Tracks and registers", color: "blue", icon: "form", text: "Logs each experiment, stores the model's version and says which one is current." },
        { id: "s3", at: [2, 2], name: "S3 artifacts", sub: "The model itself", color: "yellow", icon: "crate", text: "Holds the packaged model with its code and dependencies." },
        { id: "kserve", at: [3, 1], name: "KServe", sub: "Serves the model", color: "green", icon: "cloud", text: "Fetches the model straight from S3, so serving does not depend on MLflow being up." },
        { id: "api", at: [4, 1], name: "Predictions", sub: "MLServer, V2 protocol", color: "ink", icon: "pulse", text: "MLServer loads the model and answers requests." },
      ],
      links: [["workflow", "train"], ["dvc", "train"], ["train", "mlflow"], ["train", "s3"], ["mlflow", "kserve"], ["s3", "kserve"], ["kserve", "api"]],
    },
  },
  {
    slug: "aws-cloud-portfolio",
    name: "AWS Cloud Portfolio",
    url: `${GH}/aws-cloud-portfolio`,
    areas: ["cloud"],
    summary: "Seventeen AWS builds, from serverless to containers to AI, each with its own diagram.",
    tools: ["AWS", "Terraform", "Kubernetes", "Lambda", "Bedrock", "GitHub Actions"],
    picture: aws,
    pictureDark: awsDark,
    scene: clouds,
    about: {
      "What it is": "Seventeen builds on AWS, from a small URL shortener to live data streams and AI. Eleven are in this repository, and six larger ones have their own.",
      "How it runs": "Each build stands alone, with its architecture diagram, Terraform code and steps to deploy it. The diagram shows the parts they share, and the next tab has the diagram of each one.",
      "What to notice": "They show different answers to real needs: keeping an app up when a server fails, separating customers' data, or undoing a risky setting without waiting for a person.",
    },
  },
  {
    slug: "devsecops-github-actions",
    name: "DevSecOps GitHub Actions",
    url: `${GH}/devsecops-github-actions`,
    areas: ["security"],
    summary: "A pipeline where leaked secrets, code quality and container vulnerabilities each stop the release.",
    tools: ["GitHub Actions", "Trivy", "Gitleaks", "SonarCloud", "Kubernetes"],
    picture: devsecops,
    pictureDark: devsecopsDark,
    scene: castle,
    daylight: true,
    about: {
      "What it is": "A security-first pipeline around a small React game. The app is simple, so the pipeline is what you look at.",
      "How it runs": "Each change is searched for leaked secrets and weak dependencies, tested, and checked for quality. Only then is the image built, scanned once more and pushed. Argo CD deploys it from Git.",
      "What to notice": "The checks are gates, not reports: when one fails, nothing after it runs. The cheap ones come first, so a problem shows up early.",
    },
    flow: {
      world: "castle",
      boxes: [
        { id: "push", at: [0, 1], name: "Commit", sub: "Starts the run", color: "ink", icon: "code", text: "Every push to main starts the pipeline." },
        { id: "gitleaks", at: [1, 0], name: "Gitleaks", sub: "Leaked secrets", color: "blue", icon: "key", text: "Looks for passwords and keys in the code before anything is built." },
        { id: "trivyfs", at: [1, 2], name: "Trivy files", sub: "Dependencies", color: "blue", icon: "docs", text: "Scans dependencies and infrastructure files for known problems." },
        { id: "tests", at: [2, 1], name: "Unit tests", sub: "Vitest", color: "yellow", icon: "check", text: "Checks that the app still works." },
        { id: "sonar", at: [3, 1], name: "SonarCloud", sub: "Quality gate", color: "blue", icon: "eye", text: "Measures code quality. The pipeline goes on only if the gate passes." },
        { id: "image", at: [4, 1], name: "Image", sub: "Build, then Trivy", color: "red", icon: "crate", text: "Builds the container image and scans it before it is pushed." },
        { id: "ghcr", at: [5, 0], name: "GHCR", sub: "Image storage", color: "green", icon: "disk", text: "GitHub's container registry keeps the scanned image." },
        { id: "manifest", at: [5, 2], name: "Manifests", sub: "Ready for GitOps", color: "green", icon: "form", text: "The new version is written to the Kubernetes files, where a GitOps tool can pick it up." },
      ],
      links: [["push", "gitleaks"], ["gitleaks", "trivyfs"], ["trivyfs", "tests"], ["tests", "sonar"], ["sonar", "image"], ["image", "ghcr"], ["ghcr", "manifest"]],
    },
  },
];

/* the diagrams drawn for the AWS builds, by file in assets/projects/aws; each has a light and a dark one */
const AWS = `${GH}/aws-cloud-portfolio/tree/main`;
export const AWS_BUILDS = [
  { file: "ec2-platform", name: "EC2 platform", url: `${GH}/terraform-aws-ec2-platform`, text: "A full web stack on servers in two zones that replace themselves, with a database, shared files and 12 alarms." },
  { file: "ecs-platform", name: "ECS container platform", url: `${GH}/terraform-aws-container-platform`, text: "Fargate containers in two zones, behind HTTPS and a firewall. More start when the load goes up." },
  { file: "eks-platform", name: "EKS Kubernetes platform", url: `${GH}/terraform-aws-kubernetes-platform`, text: "Nodes in two zones, one way in through Envoy Gateway, and certificates that renew themselves." },
  { file: "clusterpilot", name: "ClusterPilot", url: `${GH}/clusterpilot`, text: "Ask a chat what is happening on an EKS cluster. It answers from live data and past events." },
  { file: "runners", name: "GitHub runners on Spot", url: `${GH}/aws-github-runners`, text: "Every CI job gets a fresh, cheap server that is gone when the job ends." },
  { file: "rds-credentials", name: "Database passwords on EKS", url: `${GH}/eks-rds-credential-patterns`, text: "One run changes the password everywhere, and it is never stored in Terraform state." },
  { file: "order-pipeline", name: "Event-driven order pipeline", url: `${AWS}/event-driven-order-pipeline`, text: "Orders fan out to separate queues, so one failure does not stop the rest. Failed messages are kept for another try." },
  { file: "auth-api", name: "Login and multi-tenant API", url: `${AWS}/serverless-auth-api`, text: "Cognito signs people in, and the login token decides whose data a request reads." },
  { file: "streaming", name: "Real-time streaming dashboard", url: `${AWS}/realtime-streaming-dashboard`, text: "A live kitchen order screen: Kinesis takes the events in, and a WebSocket pushes them to the browser." },
  { file: "ecs", name: "ECS CI/CD pipeline", url: `${AWS}/ecs-cicd-pipeline`, text: "CodePipeline builds a container and rolls it out on ECS." },
  { file: "three-tier", name: "Three-tier app", url: `${AWS}/3tier-ha-app`, text: "A web app behind a load balancer that adds and removes servers by itself." },
  { file: "drift", name: "Infrastructure drift detection", url: `${AWS}/infra-drift-detection`, text: "AWS Config spots a setting that changed, and a Lambda puts it back." },
  { file: "summarizer", name: "AI document summarizer", url: `${AWS}/ai-document-summarizer`, text: "Textract reads an uploaded document and Bedrock writes the summary." },
  { file: "fargate", name: "EKS on Fargate", url: `${AWS}/eks-fargate-deployment`, text: "Kubernetes without managing servers, behind an AWS load balancer." },
  { file: "tf-actions", name: "Terraform with GitHub Actions", url: `${AWS}/terraform-github-actions-deploy`, text: "Infrastructure changes run from GitHub, with short-lived AWS access." },
  { file: "static-hosting", name: "Secure static hosting", url: `${AWS}/secure-static-hosting`, text: "A private S3 bucket served through CloudFront, with a firewall in front." },
  { file: "url-shortener", name: "Serverless URL shortener", url: `${AWS}/serverless-url-shortener`, text: "API Gateway, Lambda and DynamoDB. The small one to start with." },
];
