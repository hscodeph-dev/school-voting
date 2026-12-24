import { NextResponse } from 'next/server';
import { z } from 'zod';
import { can, fail, guard, ok, rpcError, type Actor } from '@/lib/election-admin';
import { buildTemplate, readRows } from '@/lib/candidate-import';

async function load(actor: Actor, electionId: string) {
  if (!z.string().uuid().safeParse(electionId).success || !(await can(actor, electionId, 'candidates'))) return null;
  const [election, positions] = await Promise.all([
    actor.db.from('elections').select('status').eq('id', electionId).maybeSingle(),
    actor.db.from('election_positions').select('id,title').eq('election_id', electionId).order('sort_order'),
  ]);
  return election.data && positions.data ? { status: election.data.status as string, positions: positions.data as { id: string; title: string }[] } : null;
}

/** Download the Excel template, listing this election's positions. */
export async function GET(req: Request) {
  const a = await guard(req);
  if (a instanceof NextResponse) return a;
  const found = await load(a, new URL(req.url).searchParams.get('electionId') ?? '');
  if (!found) return fail('Not found.', 404);
  return new NextResponse(new Uint8Array(buildTemplate(found.positions)), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="candidate-template.xlsx"',
      'Cache-Control': 'no-store',
    },
  });
}

/** Register every candidate in the file, or none of them. */
export async function POST(req: Request) {
  const a = await guard(req, { write: true, upload: true });
  if (a instanceof NextResponse) return a;
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  const electionId = String(form?.get('electionId') ?? '');
  if (!(file instanceof File) || !file.size || file.size > 2_000_000 || !file.name.toLowerCase().endsWith('.xlsx')) {
    return fail('Choose an .xlsx file under 2 MB.');
  }
  const found = await load(a, electionId);
  if (!found) return fail('Not found.', 404);
  if (!['draft', 'scheduled'].includes(found.status)) return fail('This election is no longer editable at its current status.', 409);

  const existing = await a.db.from('candidates').select('candidate_number').eq('election_id', electionId);
  if (existing.error) return fail('Could not check existing candidates.', 503);
  const { rows, errors } = readRows(Buffer.from(await file.arrayBuffer()), found.positions, existing.data.map((c) => c.candidate_number));
  if (errors.length) return NextResponse.json({ error: 'Nothing was uploaded. Fix these and try again.', details: errors.slice(0, 20) }, { status: 422 });

  const created: string[] = [];
  for (const r of rows) {
    const result = await a.db.rpc('register_candidate', { p_actor: a.userId, p_election: electionId, p_data: r.data, p_position_ids: r.positionIds });
    if (result.error) {
      // Undo the rows already saved so the file can simply be uploaded again.
      let undone = true;
      if (created.length) {
        const links = await a.db.from('candidate_positions').delete().in('candidate_id', created);
        const removed = links.error ? links : await a.db.from('candidates').delete().in('id', created);
        undone = !removed.error;
      }
      const reason = (await rpcError(result.error).json()).error as string;
      return fail(`Row ${r.row}: ${reason} ${undone ? 'Nothing was uploaded.' : `${created.length} earlier row(s) were saved; check the list.`}`, 409);
    }
    created.push(result.data as string);
  }
  return ok({ imported: created.length });
}
