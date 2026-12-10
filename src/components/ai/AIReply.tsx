import { Box } from '@mui/material';
import { useFinance } from '../../store';
import { maskFinancialText } from '../../utils/privacy';

const bullet = /^(?:[-*•]|\d+\.)\s+/;

function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith('**') && part.endsWith('**')
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : part
  );
}

export function AIReply({ text }: { text: string }) {
  const balanceVisible = useFinance(state => state.balanceVisible);
  const visibleText = balanceVisible ? text : maskFinancialText(text);
  const lines = visibleText.split(/\r?\n/).map(line => line.trim());
  const blocks = [];
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (!line) continue;
    const heading = line.match(/^#{1,6}\s+(.+)$/);
    if (heading) {
      blocks.push(<h3 key={index}>{inline(heading[1])}</h3>);
    } else if (bullet.test(line)) {
      const items = [<li key={index}>{inline(line.replace(bullet, ''))}</li>];
      const start = index;
      while (index + 1 < lines.length && bullet.test(lines[index + 1])) {
        index++;
        items.push(<li key={index}>{inline(lines[index].replace(bullet, ''))}</li>);
      }
      blocks.push(<ul key={start}>{items}</ul>);
    } else {
      blocks.push(<p key={index}>{inline(line)}</p>);
    }
  }

  return (
    <Box sx={{
      color: 'text.primary',
      fontSize: { xs: 16, sm: 15 },
      lineHeight: 1.6,
      overflowWrap: 'anywhere',
      '& > *': { my: 0 },
      '& > * + *': { mt: 1 },
      '& h3': { fontSize: '1em', fontWeight: 600, pt: 0.5 },
      '& ul': { pl: 2.5 },
      '& li + li': { mt: 0.5 },
      '& strong': { fontWeight: 600 }
    }}>
      {blocks}
    </Box>
  );
}
