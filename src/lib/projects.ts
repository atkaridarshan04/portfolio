import type { ImageMetadata } from "astro";
import type { AreaId } from "@/lib/me";
import cloudnative from "@/assets/projects/arch/cloudnative.gif";
import mlops from "@/assets/projects/arch/mlops.webp";
import aws from "@/assets/projects/arch/aws.webp";
import org from "@/assets/projects/arch/org.svg";
import world from "@/assets/platform/platform-world.webp";
import devsecops from "@/assets/projects/arch/devsecops.webp";
import ship from "@/assets/scenes/ship.svg";
import observatory from "@/assets/scenes/observatory.svg";
import clouds from "@/assets/scenes/clouds.svg";
import city from "@/assets/scenes/city.svg";
import castle from "@/assets/scenes/castle.svg";

const GH = "https://github.com/atkaridarshan04";

/* One box of the clickable flow, on a grid that reads left to right.
   `text` is what it does, shown when the box is picked. */
export type Box = { id: string; at: [col: number, row: number]; name: string; sub: string; color: "red" | "blue" | "green" | "yellow" | "ink"; text: string };
export type Arch = { boxes: Box[]; links: [from: string, to: string][] };
/* `picture` is the diagram from the repository, `about` says what it shows; `flow` is the clickable version.
   `cover` stands in for a picture that is too tall for the home page. `scene` is the drawing behind the project there;
   `daylight` marks a sky bright enough to need dark text. */
export type Project = { slug: string; name: string; url: string; areas: AreaId[]; summary: string; tools: string[]; picture: ImageMetadata; cover?: ImageMetadata; darkPicture?: true; scene: ImageMetadata; daylight?: true; about: string[]; flow?: Arch };

/* The main projects only. A tool is listed only where the repository uses it. The flows follow the
   architecture section of each repository. */
export const PROJECTS: Project[] = [
  {
    slug: "atkaridarshan-org",
    name: "atkaridarshan-org",
    url: "https://github.com/atkaridarshan-org",
    areas: ["delivery"],
    summary: "A platform set up like a company's: shared CI, a deployment chart, GitOps delivery to EKS and a developer portal.",
    tools: ["Kubernetes", "AWS", "Terraform", "GitHub Actions", "ArgoCD", "Kargo", "Argo Rollouts", "Kyverno", "Helm", "Sigstore", "Trivy", "Backstage", "Grafana"],
    picture: org,
    cover: world,
    darkPicture: true,
    scene: city,
    about: ["Two lines run through the same steps. Every merge to main is built, scanned and signed, and lands in dev by itself.", "A version tag is a release. It goes to staging first, waits for a pull request to be merged, and then prod gets exactly what staging ran. The cluster refuses service images that CI did not sign."],
    flow: {
      boxes: [
        { id: "backstage", at: [0, 0], name: "Backstage", sub: "Developer portal", color: "yellow", text: "Where a team starts: create a service from a form, and see its runs, pods and owner." },
        { id: "merge", at: [0, 1], name: "Service repo", sub: "Merge or tag", color: "ink", text: "A merge goes to dev. A version tag is a release, for staging and prod." },
        { id: "ci", at: [1, 1], name: "Shared CI", sub: "Build, scan, sign", color: "red", text: "One set of workflows builds every image, scans it, signs it and lists its contents." },
        { id: "ecr", at: [2, 1], name: "Amazon ECR", sub: "Signed images", color: "blue", text: "Keeps the images. A version name always stands for a signed image." },
        { id: "kargo", at: [3, 1], name: "Kargo", sub: "Promotes", color: "red", text: "Writes the new version to the GitOps repository. For prod it opens a pull request, and merging that is the approval." },
        { id: "kyverno", at: [3, 2], name: "Kyverno", sub: "Refuses unsigned", color: "blue", text: "In project namespaces, refuses any platform image that the shared CI did not sign." },
        { id: "argocd", at: [4, 1], name: "Argo CD", sub: "Deploys to EKS", color: "red", text: "Makes the cluster match Git." },
        { id: "dev", at: [5, 0], name: "dev", sub: "Every merge", color: "green", text: "Gets every merge by itself." },
        { id: "staging", at: [5, 1], name: "staging", sub: "Releases", color: "green", text: "Gets each release by itself." },
        { id: "prod", at: [5, 2], name: "prod", sub: "After approval", color: "green", text: "Can start as a canary on a few pods. If it fails there, the old version comes back by itself." },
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
    scene: ship,
    about: ["A push to GitHub starts a Jenkins job. It checks the dependencies with OWASP, the code with SonarQube and the files with Trivy, then builds the Docker image and pushes it.", "A second Jenkins job writes the new image version to Git. Argo CD sees the change and deploys it to Kubernetes. Prometheus and Grafana watch the result, and an email goes out."],
    flow: {
      boxes: [
        { id: "registry", at: [0, 1], name: "Image registry", sub: "New version", color: "ink", text: "A git push ends in a new image. Everything after this point starts from that image." },
        { id: "kargo", at: [1, 1], name: "Kargo", sub: "Promotes", color: "red", text: "Watches the registry and moves the version from dev to staging to prod. Each move is a pull request." },
        { id: "argocd", at: [2, 1], name: "Argo CD", sub: "Syncs", color: "red", text: "Keeps each environment equal to its Kustomize overlay in Git." },
        { id: "kyverno", at: [2, 0], name: "Kyverno", sub: "Checks the rules", color: "blue", text: "Checks everything that enters the cluster, together with Pod Security Admission." },
        { id: "vault", at: [2, 2], name: "Vault", sub: "Keeps secrets", color: "blue", text: "Holds the MongoDB credentials, so they never touch Git." },
        { id: "rollouts", at: [3, 1], name: "Argo Rollouts", sub: "Canary release", color: "green", text: "Runs the new version of the frontend and backend next to the old one before it takes over." },
        { id: "istio", at: [3, 0], name: "Istio", sub: "Splits traffic", color: "green", text: "Sends a share of the traffic to the canary, and encrypts every connection between services." },
        { id: "eso", at: [3, 2], name: "External Secrets", sub: "Copies secrets", color: "blue", text: "Reads the credentials from Vault and turns them into a Kubernetes secret." },
        { id: "db", at: [4, 1], name: "MongoDB", sub: "App data", color: "yellow", text: "The database of the app. Network policies let only the backend reach it." },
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
    about: ["DVC keeps every version of the data in S3. A Kubernetes job trains the model, and MLflow records each run.", "The model's version goes to the registry and its files go to S3. From there it is used for batch predictions, or served live by KServe."],
    flow: {
      boxes: [
        { id: "dvc", at: [0, 1], name: "DVC and S3", sub: "Versioned data", color: "yellow", text: "Every version of the dataset is kept in S3, so a training run can be repeated." },
        { id: "train", at: [1, 1], name: "Training job", sub: "Kubernetes Job", color: "red", text: "Pulls the data, trains the model and disappears when it is done." },
        { id: "mlflow", at: [2, 0], name: "MLflow", sub: "Tracks and registers", color: "blue", text: "Logs each experiment, stores the model's version and says which one is current." },
        { id: "s3", at: [2, 2], name: "S3 artifacts", sub: "The model itself", color: "yellow", text: "Holds the packaged model with its code and dependencies." },
        { id: "kserve", at: [3, 1], name: "KServe", sub: "Serves the model", color: "green", text: "Fetches the model straight from S3, so serving does not depend on MLflow being up." },
        { id: "api", at: [4, 1], name: "Predictions", sub: "MLServer, V2 protocol", color: "ink", text: "MLServer loads the model and answers requests." },
      ],
      links: [["dvc", "train"], ["train", "mlflow"], ["train", "s3"], ["mlflow", "kserve"], ["s3", "kserve"], ["kserve", "api"]],
    },
  },
  {
    slug: "aws-cloud-portfolio",
    name: "AWS Cloud Portfolio",
    url: `${GH}/aws-cloud-portfolio`,
    areas: ["cloud"],
    summary: "Seventeen AWS builds, from serverless to containers to AI. Eleven of them are here with their diagrams.",
    tools: ["AWS", "Terraform", "Kubernetes", "Lambda", "Bedrock", "GitHub Actions"],
    picture: aws,
    darkPicture: true,
    scene: clouds,
    about: ["One repository, grouped by what each build teaches: networking, compute, containers, serverless, data and AI.", "Security, monitoring and automated delivery run through all of it. Each build has its own diagram in the next tab."],
  },
  {
    slug: "devsecops-github-actions",
    name: "DevSecOps GitHub Actions",
    url: `${GH}/devsecops-github-actions`,
    areas: ["security"],
    summary: "A pipeline where leaked secrets, code quality and container vulnerabilities each stop the release.",
    tools: ["GitHub Actions", "Trivy", "Gitleaks", "SonarCloud", "Kubernetes"],
    picture: devsecops,
    scene: castle,
    daylight: true,
    about: ["Every change passes the same gates in order: a search for leaked secrets, a scan of dependencies, unit tests, and a code quality gate.", "Only then is the image built, scanned once more and pushed to GitHub's registry. The new version is written to Git, and Argo CD deploys it to Kubernetes."],
    flow: {
      boxes: [
        { id: "push", at: [0, 1], name: "Commit", sub: "Starts the run", color: "ink", text: "Every push to main starts the pipeline." },
        { id: "gitleaks", at: [1, 0], name: "Gitleaks", sub: "Leaked secrets", color: "blue", text: "Looks for passwords and keys in the code before anything is built." },
        { id: "trivyfs", at: [1, 2], name: "Trivy files", sub: "Dependencies", color: "blue", text: "Scans dependencies and infrastructure files for known problems." },
        { id: "tests", at: [2, 1], name: "Unit tests", sub: "Vitest", color: "yellow", text: "Checks that the app still works." },
        { id: "sonar", at: [3, 1], name: "SonarCloud", sub: "Quality gate", color: "blue", text: "Measures code quality. The pipeline goes on only if the gate passes." },
        { id: "image", at: [4, 1], name: "Image", sub: "Build, then Trivy", color: "red", text: "Builds the container image and scans it before it is pushed." },
        { id: "ghcr", at: [5, 0], name: "GHCR", sub: "Image storage", color: "green", text: "GitHub's container registry keeps the scanned image." },
        { id: "manifest", at: [5, 2], name: "Manifests", sub: "Ready for GitOps", color: "green", text: "The new version is written to the Kubernetes files, where a GitOps tool can pick it up." },
      ],
      links: [["push", "gitleaks"], ["push", "trivyfs"], ["gitleaks", "tests"], ["trivyfs", "tests"], ["tests", "sonar"], ["sonar", "image"], ["image", "ghcr"], ["image", "manifest"]],
    },
  },
];

/* the diagrams drawn for the AWS builds, by file in assets/projects/aws */
const AWS = `${GH}/aws-cloud-portfolio/tree/main`;
export const AWS_BUILDS = [
  { file: "order-pipeline", name: "Event-driven order pipeline", url: `${AWS}/event-driven-order-pipeline`, text: "Orders fan out to separate queues, so one failure does not stop the rest. Failed messages are kept for another try." },
  { file: "auth-api", name: "Login and multi-tenant API", url: `${AWS}/serverless-auth-api`, text: "Cognito signs people in, and each tenant can only reach its own data." },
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

export const ORG_SHOTS = [
  { file: "backstage", name: "Backstage: every service in one place" },
  { file: "kargo", name: "Kargo: versions move from dev to prod" },
  { file: "argocd", name: "Argo CD: the cluster stays equal to Git" },
  { file: "grafana", name: "Grafana: traffic, load and logs" },
];

/* tools no project above shows */
export const ALSO = ["Packer", "Pulumi", "Ansible", "Docker", "OPA", "Jaeger", "Python", "Bash", "Java", "C++", "Linux"];
