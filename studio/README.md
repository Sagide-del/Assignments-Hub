# Assignment Hub Journal editor

This is the no-code editor for public Assignment Hub articles. It uses the
public `production` dataset in Sanity project `0icg5xhd`.

## First deployment

1. Run `npm install` in this directory.
2. Run `npm run deploy` and complete the Sanity browser sign-in.
3. Choose the hosted Studio address suggested by Sanity, for example
   `assignment-hub-journal.sanity.studio`.

Publishing an article stores it in Sanity. The Sanity publish webhook then
starts the GitHub `Publish frontend cutover` workflow, which rebuilds the
static article, sitemap and Article schema on `assignmenthub.co.ke`.
