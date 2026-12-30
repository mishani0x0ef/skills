# GitLab merge requests

Use the GitLab integration or the following GitLab CLI commands. For an MR URL, use the project URL before `/-/merge_requests/` as <project> and the project-local number after it as <iid>. For the current project omit `-R <project>`. For current-branch discovery use the branch name in place of <iid>, then use the returned IID for the diff.

```sh
glab mr view <iid> -R <project> --output json
glab mr diff <iid> -R <project> --raw
```

Use the title and description for intent. Set the label to `MR !123`, the slug to `mr-123`, and the link to `web_url`, substituting the actual IID.

Read the raw patch and use `git apply --numstat` on the same patch to count additions and deletions without applying it. Check coverage against the MR file list or exact change count when available. If the patch is limited or incomplete, use the main skill's Git fallback with `diff_refs.base_sha` and `diff_refs.head_sha` when available.
