export interface Task {
  task: string;
  commands: string;
  /** Extra words that find it. */
  words: string;
  /** What can be lost. Only for commands that destroy or rewrite. */
  warning?: string;
}

const task = (task: string, commands: string, words = "", warning?: string): Task => ({ task, commands, words, warning });

export const TASKS: Task[] = [
  task("Start a repository", "git init", "new create"),
  task("Copy a repository", "git clone <url>", "download checkout"),
  task("See what has changed", "git status\ngit diff\ngit diff --staged", "show modifications compare"),
  task("Stage changes", "git add <file>\ngit add -p", "add index partial hunk"),
  task("Unstage a file", "git restore --staged <file>", "remove from index undo add reset"),
  task("Commit staged changes", "git commit -m 'message'", "save"),
  task(
    "Change the last commit",
    "git commit --amend\ngit commit --amend --no-edit",
    "fix message add forgotten file edit",
    "Rewrites the last commit. If it was pushed, others' history will no longer match.",
  ),
  task("Undo the last commit, keep the changes", "git reset --soft HEAD~1", "uncommit"),
  task(
    "Undo the last commit and throw the changes away",
    "git reset --hard HEAD~1",
    "delete remove discard",
    "Deletes the commit and every uncommitted change to tracked files.",
  ),
  task("Undo a commit that was already pushed", "git revert <commit>\ngit push", "rollback safe reverse"),
  task(
    "Throw away changes to one file",
    "git restore <file>",
    "discard undo revert checkout",
    "The uncommitted changes in that file cannot be recovered.",
  ),
  task(
    "Throw away all uncommitted changes",
    "git restore --staged --worktree .",
    "discard everything reset clean",
    "Uncommitted changes to tracked files cannot be recovered.",
  ),
  task(
    "Delete untracked files",
    "git clean -n\ngit clean -fd",
    "remove new files clean",
    "Run the -n line first: it only lists. Deleted files cannot be recovered.",
  ),
  task(
    "Make the branch match the remote",
    "git fetch origin\ngit reset --hard origin/<branch>",
    "sync overwrite local",
    "Discards local commits and uncommitted changes.",
  ),
  task("Create a branch and switch to it", "git switch -c <branch>", "new checkout"),
  task("Switch branch", "git switch <branch>\ngit switch -", "checkout change previous"),
  task("List branches", "git branch\ngit branch -a\ngit branch -vv", "show remote"),
  task(
    "Rename a branch",
    "git branch -m <new-name>\ngit push origin -u <new-name>\ngit push origin --delete <old-name>",
    "move",
    "The last line removes the old branch from the server.",
  ),
  task("Delete a merged branch", "git branch -d <branch>", "remove local"),
  task("Force delete a branch", "git branch -D <branch>", "remove unmerged local", "Commits that are only on this branch become hard to find."),
  task("Delete a branch on the server", "git push origin --delete <branch>", "remove remote", "Removes it for everyone who uses the server."),
  task("Get changes from the server", "git fetch\ngit pull", "update download sync"),
  task("Pull and keep history straight", "git pull --rebase", "update linear"),
  task("Send commits to the server", "git push\ngit push -u origin <branch>", "upload publish first upstream"),
  task(
    "Force push safely",
    "git push --force-with-lease",
    "overwrite remote rewrite",
    "Replaces the branch on the server. --force-with-lease stops if someone else pushed.",
  ),
  task("Merge a branch", "git switch <target>\ngit merge <branch>", "combine join"),
  task("Merge as one commit", "git merge --squash <branch>\ngit commit", "squash combine"),
  task("Stop a merge with conflicts", "git merge --abort", "cancel undo conflict", "Conflict fixes made during the merge are lost."),
  task("Resolve a conflict", "git status\n# edit the files, then\ngit add <file>\ngit merge --continue", "merge fix"),
  task(
    "Rebase onto another branch",
    "git rebase <base>\ngit rebase --continue\ngit rebase --abort",
    "move replay update",
    "Rewrites commits. Avoid it on a branch others share.",
  ),
  task(
    "Squash or reorder recent commits",
    "git rebase -i HEAD~3",
    "interactive combine edit history fixup",
    "Rewrites commits. A line removed from the list drops that commit.",
  ),
  task("Copy one commit to this branch", "git cherry-pick <commit>", "apply move"),
  task("Put changes aside for later", "git stash push -m 'note'\ngit stash push -u", "save shelve untracked"),
  task("Bring stashed changes back", "git stash list\ngit stash pop\ngit stash apply stash@{1}", "restore unstash"),
  task("Delete stashes", "git stash drop stash@{0}\ngit stash clear", "remove", "Dropped stashes are very hard to recover."),
  task("See the history", "git log --oneline --graph --decorate --all", "log show commits tree"),
  task("See the history of a file", "git log --follow -p -- <file>", "changes log"),
  task("Find who changed a line", "git blame <file>\ngit blame -L 10,20 <file>", "author annotate"),
  task("Search commits", "git log --grep='text'\ngit log -S'code'\ngit log --author='name'", "find message pickaxe"),
  task("Search the files", "git grep 'text'", "find"),
  task("Show one commit", "git show <commit>", "details view"),
  task("Find the commit that broke something", "git bisect start\ngit bisect bad\ngit bisect good <commit>\ngit bisect reset", "bug binary search"),
  task("Recover a lost commit or branch", "git reflog\ngit branch <name> <commit>", "restore deleted undo reset rescue"),
  task(
    "Get one file from another commit",
    "git restore --source=<commit> -- <file>",
    "old version checkout",
    "Overwrites the file's uncommitted changes.",
  ),
  task("Look at an old commit", "git switch --detach <commit>\ngit switch -", "checkout detached head time travel"),
  task("Stop tracking a file but keep it", "git rm --cached <file>\n# then add it to .gitignore", "untrack ignore remove"),
  task("Delete or rename a file", "git rm <file>\ngit mv <old> <new>", "remove move", "git rm deletes the file from disk too."),
  task("Tag a release", "git tag -a v1.0.0 -m 'Version 1.0.0'\ngit push origin v1.0.0", "version mark"),
  task("Delete a tag", "git tag -d v1.0.0\ngit push origin --delete v1.0.0", "remove", "Removes the tag locally and on the server."),
  task(
    "Set your name and email",
    "git config --global user.name 'Your Name'\ngit config --global user.email 'you@example.com'",
    "configure identity setup author",
  ),
  task("See or change the remote", "git remote -v\ngit remote add origin <url>\ngit remote set-url origin <url>", "origin url upstream"),
  task("Remove deleted remote branches", "git fetch --prune", "clean stale"),
  task("Work on two branches at once", "git worktree add ../<folder> <branch>\ngit worktree remove ../<folder>", "parallel folder"),
  task("Add a repository inside another", "git submodule add <url> <path>\ngit submodule update --init --recursive", "submodules nested"),
  task(
    "Remove a secret from all history",
    "git filter-repo --invert-paths --path <file>",
    "purge leaked key large file rewrite",
    "Rewrites every commit and needs git-filter-repo installed. Change the leaked secret too.",
  ),
];
