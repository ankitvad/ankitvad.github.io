---
title: Downloading PHDComics WebComics
date: 2015-01-15
slug: downloadingphdcomicswebcomics
description: A simple BASH+Python script to sequentially download PHDComics comic strips, after the usual tools got a 403.
tags: [bash, python, scraping]
---

For so long i've wanted to download all of the [PHDComics](http://phdcomics.com/comics.php) web comics. For those of you who don't know what it is, PHDComics are a series of web comics by Jorge Cham that depict the common idiosyncrasies of Graduate School and the Grad Student's life. They are pretty Hilarious. :D

Anyways, so i finally sat to write a simple script that could download all of the comics for me. Sounds simple right? A simple loop, curl/wget and presto, all images downloaded. Nopes.!! Took me a good 1 Hour and 15 minutes to figure stuff out and write it down.

## The Problem

I'm not sure why or how, but, the PHDComics web servers have somehow banned the normal tools like "wget", "curl/libcurl", "lynx" etc. from accessing their servers. They just send really awesome 403-Errors. So, it seemed that Python was the only way to go. Python with "urllib" and "BeautifulSoup" would have easily scraped everything in no time. But, 15 minutes in and i realized that there's this tool called **[w3m](http://w3m.sourceforge.net/)** which is a terminal browser like lynx, and while it's not that popular, it is capable of dumping the source code of a website, which is cool..

## The Solution..

Now that i found w3m, i started messing with it, and it was able to successfully connect and send cookies to the PHDComics host. Now, the only problem with w3m is that if you try to open an image file directly with it, it gets saved in the root directory under the `.w3m` folder with some random filename, and there is no way to control the output directory. Not only this, it also opens the image file after downloading in firefox/iceweasel. Now, i have no problem in renaming files. A simple `ls` command should suffice but, there is NO-WAY in hell I'm closing 1776 tabs in Iceweasel. No Sir. NO! So the only thing left to do was to call in a little bit of Python to make downloading and renaming of the file a little bit easier. Also, since I'm getting the source code for the file, i don't require the BeautifulSoup module and hence the Python distribution (..out of the box) should work without any extra module support.

Now for the code:

```bash
for i in {1..1776}
do
  w3m -dump_source "http://phdcomics.com/comics/archive.php?comicid="$i>test.txt
  file_line=$(grep "<td bgcolor=#FFFFFF align=center><img id=comic name=comic src=http://www.phdcomics.com/comics/archive/" test.txt)
  x="${file_line#*src=}"
  x="${x%% *}"
  python test.py $i $x
  echo -e "Recieved Image: "$i
  echo -e " "
done
```

Here, `-dump_source` very successfully ports the whole HTML static source to a test TXT file. Now, PHDComics have a very simple page structure and the image is always linked after the same tag, ie. `<td bgcolor=#FFFFFF align=center><img id=comic name=comic src=http://www.phdcomics.com/comics/archive/` followed by the image name. This makes it very easy to "grep" the line containing these things. After that there is just very simple RegEX that is awesome in BASH.

`x="${file_line#*src=}"` successfully removes everything before and including "src=" from the URL. `x="${x%% *}"` removes everything after the URL. Hence, after this, we are just left with the URL of the image file in the variable `x`. This, along with the counter ie. `i`, is passed to the Python program `test.py`:

```python
import urllib
import sys
count=sys.argv[1]
url=sys.argv[2]
urllib.urlretrieve(url,"%s.gif"%count)
```

This saves all of the images in the directory, in a proper sequential order.

An hour to write the code. 35 minutes to download all the files (..1776 images), and now I'm off to convert the images to send to my Kindle. Whew!!

BASH has this raw power, which i love. SO-SO much.!!
