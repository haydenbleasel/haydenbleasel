---
title: Conceptual integrity
description: Fred Brooks called the architect the user's agent. Now that agents do the implementing, the architect's job is most of the job.
date: 2026-11-29
---

"The architect of a system, like the architect of a building, is the user's agent."

Fred Brooks wrote that in [The Mythical Man-Month](https://en.wikipedia.org/wiki/The_Mythical_Man-Month) in 1975. He meant a person.

Brooks had managed IBM's System/360 hardware and then its operating system, OS/360. The book's [central idea](https://ptgmedia.pearsoncmg.com/images/0201835959/samplechapter/chap4.html) is conceptual integrity, a system that reflects one set of design ideas instead of many good but unrelated ones. He called it "the most important consideration in system design", even if it meant leaving out "certain anomalous features and improvements".

The problem was that integrity needs design to come from "one mind, or from a very small number of agreeing resonant minds", and schedules need many hands. His fix was to split the work. A few architects decided what the system did, and everyone else built it. Gerrit Blaauw, one of System/360's architects, put it as "Where architecture tells what happens, implementation tells how it is made to happen."

The split worked on System/360. On OS/360, the project Brooks ran himself, he saw it "fail through lack of application".

## Many hands

The implementers are agents now.

The line most people remember from the book is [Brooks's law](https://en.wikipedia.org/wiki/Brooks%27s_law): "adding manpower to a late software project makes it later." New people have to be trained by the people already on the project, and every person you add is someone else to coordinate with. Three people have three pairs who might need to talk. Four have six, and ten have 45.

Agents skip most of that. They get up to speed by reading the repo, and they mostly take direction from one person instead of from each other. That's the reverse of Brooks's problem. You can add as many hands as you like without adding a single mind.

In October, GitHub counted more than 1,000 contributions on my account, and agents did all of it. Most of the public work went into Blume, Ultracite, Files SDK and Sendoff. Given the right direction, they [write better code than I would](/writing/two-kinds-of-code-review). My part was closer to a tech lead's, deciding what got built, how it fit together and when to say no.

Hands were never the scarce part, though. [Wes McKinney](https://wesmckinney.com/blog/mythical-agent-month/) put it as "the bottleneck was never hands on keyboards". [Simon Willison](https://simonwillison.net/2026/Aug/19/conceptual-integrity-and-counting-lines-of-code/) compared agent-built software to the Winchester Mystery House, which kept getting new rooms for decades. When a room is that cheap to add, it's hard to stop. They both land on conceptual integrity as the hard part again.

There's a detail in Brooks I think gets less attention, which is what he thought the architect was for.

## The user's agent

Brooks defines architecture as "the complete and detailed specification of the user interface". For a computer, that was the programming manual. The architect worked "in the unalloyed interest of the user, as opposed to the interests of the salesman, the fabricator, etc."

That's a product designer's job description. "What happens" is the product half, and the interface spec is the design half.

I think it's also most of the job now. Once agents do the implementing, everyone directing them is doing Brooks's architect job, and product designers have been practicing it for their whole careers.

Brooks was careful not to rank this above engineering, and I'd like to be too. Setting the spec isn't "more creative work than the designing of implementations. It is just different creative work."

Plenty of engineers have always done the architect's job. The difference is that it's now most of the day. (Brooks also spent a few pages answering the worry that architects would become an "aristocracy". Agents don't seem to mind.)

I started as a product design intern at Palantir, then led product and design at Spaceship and ran an agency. After that came Chief Product Officer at Corellium, DX engineer at Vercel and now Member of Technical Staff at OpenAI. The titles moved towards engineering. The work moved towards product.

Now that implementation is effectively sorted, most of my thinking goes into what to build, and I have more room for design than I used to, mostly branding.

A lot of that thinking is about what to leave out. I still think [a reductive approach](/writing/taking-away) is the key to great interfaces. AI chat apps took it to the extreme, collapsing whole dashboards into a single "What's on your mind?" composer.

Brooks's version is that "the conceptual integrity of a system determines its ease of use", and that "good features and ideas that do not integrate with a system's basic concepts are best left out."

## Cheap features

Agents make it much harder to tell what to leave out. Simon's version is that discipline used to be "enforced on you by the amount of time it took". A feature that would take a week was easy to forget about. One that takes an hour is easy to justify.

I've done it myself. Agents have let me [ship features I'd have skipped](/writing/open-source) because of how big they were or the maintenance they'd add.

Brooks also described the second-system effect. While an architect designs their first system, the frills that occur to them get stored away "to be used 'next time'", and they all end up in the second. With agents there's no next time. The frills ship today.

Cheap features have an upside, though. Instead of a one-year roadmap to get to what a user actually wants, you can ship most of it in v1.

I think Brooks's own test covers both. It asks whether a feature fits the system's basic concepts, so the number of features was never the point. The ones that fit belong, however many there are, and the ones that don't are best left out, however cheap they were. Cheap features change when you can ship them, not which ones belong.

Even his escape hatch got cheaper. When too many good ideas don't fit, he says "one scraps the whole system and starts again on an integrated system with different basic concepts". With agents, starting again can take days.

However it's built, I like to believe, optimistically and sometimes naively, that we all share an underlying sense of what good design is. It's why companies with brilliant brands and design, like Apple, come out on top. People might not count features, but they can tell when a product holds together.

## Passing the word

Brooks's answer to keeping integrity across many hands was a chapter called "Passing the Word".

The architecture gets written down as a manual. No manual answers everything, so the architect also keeps a telephone log of every question an implementer asks, with its answer. "Each week the logs of the several architects are concatenated, reproduced, and distributed to the users and implementers."

That's an AGENTS.md file. When an agent takes a wrong turn, you write down the answer so the next one doesn't, and the file sits next to the types, lint rules, tests and docs as the manual. It's the same move as [writing taste down](/writing/two-kinds-of-code-review) for review.

Brooks's log went out once a week. Agents read it on every turn and follow it literally, so the architect's writing matters more than it ever has. Every wrong turn is a question the manual didn't answer, which is why an agent's bug report is a usability test you didn't have to run.

Design is next. Models already work at high fidelity, but left alone, their design is same-y. It's what happens when an empty repo leaves an agent with nothing but [the model's defaults](/writing/defaults).

With specific skills and instructions, though, models can do exceptional work. The new [Ultracite](https://ultracite.ai) brand took a combination of a frontier model, highly specific skills and lots of iteration. We're at the start of this, and I'm optimistic.

In 1986, Brooks wrote [No Silver Bullet](https://en.wikipedia.org/wiki/No_Silver_Bullet), arguing that the hard part of software is "the specification, design, and testing of this conceptual construct, not the labor of representing it". The labor is mostly handled now. He also noticed that the systems that "excited passionate fans" came from "one or a few designing minds". I think the people who do well over the next few years will be the ones who've practiced owning the whole thing and leaving things out, whatever their title says.

Brooks called the architect the user's agent. We have plenty of agents now. Someone still has to be the user's.
