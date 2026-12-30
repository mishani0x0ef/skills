# GitHub pull requests

Use the GitHub integration or the following GitHub CLI commands. Replace <pr> with the PR number or URL. Omit it for the current branch. For a number in another repository, pass `-R [HOST/]OWNER/REPO` to both commands.

```sh
gh pr view <pr> --json number,title,url,body,baseRefName,headRefName,baseRefOid,headRefOid,changedFiles,files
gh pr diff <pr>
```

Use the title and body for intent. Set the label to `PR #123`, the slug to `pr-123`, and the link to the returned URL, substituting the actual number.

Use each file's path, additions, and deletions. Compare the file list and patch with `changedFiles`. If incomplete, use the main skill's Git fallback with `baseRefOid` and `headRefOid`.
