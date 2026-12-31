/** What a new LaTeX document starts with, and what the sample shows. */
export const STARTER = String.raw`\documentclass{article}
\usepackage{amsmath}

\title{Untitled}
\author{}
\date{\today}

\begin{document}
\maketitle

\section{Introduction}
Start writing here. Inline math looks like $e^{i\pi} + 1 = 0$.

\end{document}
`;

export const SAMPLE = String.raw`\documentclass{article}
\usepackage{amsmath}

\newcommand{\R}{\mathbb{R}}

\title{Notes on the Gaussian Integral}
\author{Ada Example}
\date{\today}

\begin{document}
\maketitle

\begin{abstract}
A short note showing what the preview can typeset: sections, equations, references,
lists and tables.
\end{abstract}

\tableofcontents

\section{The integral}\label{sec:integral}
For every real number $x \in \R$ the function $e^{-x^2}$ is positive, and
\begin{equation}\label{eq:gauss}
  \int_{-\infty}^{\infty} e^{-x^2} \, dx = \sqrt{\pi}.
\end{equation}

\subsection{Why it holds}
Square the left side of \eqref{eq:gauss} and change to polar coordinates:
\begin{align}
  I^2 &= \int_0^{2\pi}\!\!\int_0^{\infty} e^{-r^2} r \, dr \, d\theta \\
      &= \pi.
\end{align}

\begin{theorem}
The integral in Section~\ref{sec:integral} converges absolutely.
\end{theorem}

\begin{proof}
The integrand is bounded by $e^{-|x|+1}$.
\end{proof}

\section{Where it is used}
\begin{itemize}
  \item The \textbf{normal distribution} in statistics.
  \item Heat flow, where it is the \emph{fundamental solution}.
\end{itemize}

\begin{table}
\centering
\begin{tabular}{lcr}
\toprule
Name & Symbol & Value \\
\midrule
Pi & $\pi$ & 3.14159 \\
Root of pi & $\sqrt{\pi}$ & 1.77245 \\
\bottomrule
\end{tabular}
\caption{Constants that appear above.}
\end{table}

\end{document}
`;
