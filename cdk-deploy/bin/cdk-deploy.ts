#!/usr/bin/env node
import { deployReactSpa } from "react-app-cdk-deploy"

deployReactSpa({
  stackName: "ReactTemplateFrontEndStack",
  domainName: "react-template.ruchij.com",
  artifactBucket: "react-template-bundles.ruchij.com",
  // Set by the cleanup-branch-environment workflow, which runs on main and so
  // can't rely on GITHUB_REF_NAME to name the deleted branch. Unset otherwise.
  branch: process.env.DEPLOY_BRANCH
}).catch((error) => {
  console.error(error)
  process.exit(1)
})
